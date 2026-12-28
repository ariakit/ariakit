// Makes the plan for `update`, which brings our files in a project to another
// version. It writes nothing.
import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import type { Failure } from "./api.ts";
import { checkPlan } from "./change-project.ts";
import { CONFIG_FILE, formatConfig } from "./config.ts";
import { catchFileFailure } from "./file-failure.ts";
import { readTextFile } from "./files.ts";
import { formatLike } from "./format-files.ts";
import { findForms } from "./format-forms.ts";
import type { FindFormattersOptions, FormatText } from "./format.ts";
import { getInstallCommand } from "./install-command.ts";
import { checkRanges, checkRequirements, comparePackages } from "./packages.ts";
import type { PackageProblems } from "./packages.ts";
import { placeIndexCss } from "./place-files.ts";
import { readProject } from "./project.ts";
import type { Project } from "./project.ts";
import type {
  FileId,
  Manifest,
  Plan,
  PlanUpdate,
  ProjectConfig,
  Result,
  UpdateOptions,
} from "./protocol.ts";
import { getFiles } from "./requests.ts";
import type { GetFilesParams } from "./requests.ts";
import type { ImportConfig } from "./source.ts";
import { getEndings } from "./tsconfig.ts";
import { updateFiles } from "./update-files.ts";
import type { UpdatedFiles, Version } from "./update-files.ts";

/**
 * How many earlier versions the program asks for. Each one is a request, and
 * the server allows `MAX_REQUESTS_PER_MINUTE`.
 */
const MAX_EARLIER = 10;

/** A request that failed while the program merged the files. */
class RequestError extends Error {
  readonly failure: Failure;
  constructor(failure: Failure) {
    super(failure.message);
    this.failure = failure;
  }
}

/** The packages that these files need, with the ones for development apart. */
function getPackages(files: FileId[], manifest: Manifest) {
  const pick = (type: "packages" | "devPackages") => {
    const names = files.flatMap((id) => manifest.files[id]?.[type] ?? []);
    const result: Record<string, string> = {};
    for (const name of [...new Set(names)].sort()) {
      const range = manifest.packages[name];
      if (!range) throw new Error(`The new version has no range for ${name}`);
      result[name] = range;
    }
    return result;
  };
  return { normal: pick("packages"), dev: pick("devPackages") };
}

function hasCrlf(text: string | null) {
  return !!text?.includes("\r\n");
}

interface PlanTextsParams {
  project: Project;
  config: ProjectConfig;
  settings: ImportConfig;
  next: Version;
  updated: UpdatedFiles;
  formats: FormatText[];
}

/** The files that are in no version: `index.css` and the config. */
async function planOtherFiles({
  project,
  config,
  settings,
  next,
  updated,
  formats,
}: PlanTextsParams) {
  const write: Plan["write"] = [];
  const notes: Plan["notes"] = [];
  const add = async ({ path, text, before }: Plan["write"][number]) => {
    const formatted =
      before == null
        ? undefined
        : await formatLike({ path, text, before, formats });
    const ownText =
      hasCrlf(before) && !hasCrlf(text) ? text.replaceAll("\n", "\r\n") : text;
    const newText = formatted ?? ownText;
    if (newText === before) return;
    write.push({ path, text: newText, before });
  };

  const { folders } = config;
  const { addedStyles, removedStyles } = updated;
  if (addedStyles.length || removedStyles.length) {
    const path = posix.join(folders.styles, "index.css");
    const existing = readTextFile(join(project.path, path));
    if (existing == null) {
      const message = `${path} is not there, so it is not updated.`;
      notes.push({ code: "NOT_FOUND", path, message });
    } else {
      const text = placeIndexCss({
        manifest: next.manifest,
        files: addedStyles,
        folders,
        existing,
        removed: removedStyles,
      });
      await add({ path, text, before: existing });
    }
  }

  const isNewVersion = next.version !== config.version;
  const earlier = isNewVersion
    ? [
        ...config.earlier.filter(
          (version) => version !== config.version && version !== next.version,
        ),
        config.version,
      ]
    : config.earlier;
  const newConfig: ProjectConfig = {
    ...config,
    version: next.version,
    earlier,
    endings: settings.endings,
    files: updated.files,
    mine: updated.mine,
    pinned: updated.pinned,
  };
  // The person can write this file in another format.
  const text = formatConfig(newConfig);
  if (text !== formatConfig(config)) {
    await add({ path: CONFIG_FILE, text, before: project.configText });
  }
  return { write, notes };
}

export interface PlanUpdateOptions
  extends UpdateOptions, Pick<FindFormattersOptions, "onFormat"> {}

async function makePlan({
  client,
  project: path,
  version,
  mine = [],
  new: newSide = [],
  isRetry,
  rest,
  getSide,
  signal,
  onFormat,
}: PlanUpdateOptions): Promise<Result<Plan>> {
  const projectResult = readProject(path, client);
  if (!projectResult.ok) {
    if (projectResult.code !== "PROJECT") return projectResult;
    const { packages } = projectResult.data;
    if (!packages) return projectResult;
    // The other packages have nothing to update.
    const updatable = packages.filter((name) =>
      existsSync(join(path, name, CONFIG_FILE)),
    );
    return { ...projectResult, data: { packages: updatable } };
  }
  const project = projectResult.value;
  const { config } = project;
  if (!config) {
    const message = `There is no ${CONFIG_FILE} in ${path}, so there is nothing to update.`;
    return { ok: false, code: "CONFIG", message };
  }

  const getAllFiles = (params: Pick<GetFilesParams, "version" | "from">) =>
    getFiles({ client, names: ["ui/*"], signal, ...params });

  // The answer about the version of the project says which one is the newest.
  const current = await getAllFiles({ version: config.version });
  if (!current.ok) return current;
  const nextVersion = version ?? current.value.latest;
  const next =
    nextVersion === config.version
      ? current
      : await getAllFiles({ version: nextVersion, from: config.version });
  if (!next.ok) return next;
  const { notice } = next;
  const { manifest } = next.value;

  const wrongRange = checkRanges(manifest);
  if (wrongRange) return { ...wrongRange, notice };
  // An agent compares and installs the packages itself, as for `add`.
  const requirements =
    client === "cli"
      ? checkRequirements(project, manifest.requires)
      : ({ ok: true, value: {} } as const);
  if (!requirements.ok) return { ...requirements, notice };

  const loadVersion = async (name: string) => {
    const answer = await getAllFiles({ version: name });
    if (answer.ok) return answer.value;
    // A person can edit `ariakit.json`, and the other versions still help.
    if (answer.code === "VERSION") return;
    throw new RequestError(answer);
  };
  // Each answer has the texts of all files.
  const versions = new Map<string, Promise<Version | undefined>>([
    [config.version, Promise.resolve(current.value)],
    [next.value.version, Promise.resolve(next.value)],
  ]);
  const getVersion = (name: string) => {
    const version = versions.get(name) ?? loadVersion(name);
    versions.set(name, version);
    return version;
  };
  const getEarlier = async () => {
    const answers = config.earlier
      .filter((earlier) => earlier !== config.version)
      .slice(-MAX_EARLIER)
      .map(getVersion);
    return (await Promise.all(answers)).flatMap((answer) => answer ?? []);
  };

  const settings: ImportConfig = {
    folders: config.folders,
    imports: config.imports,
    endings: getEndings(path, config.folders.components),
    useClient: config.useClient,
  };
  // After an error, many texts can still wait for a formatter.
  const controller = new AbortController();
  const signals = [controller.signal, ...(signal ? [signal] : [])];
  const formatters = findForms(path, {
    signal: AbortSignal.any(signals),
    onFormat,
  });
  let result: Result<UpdatedFiles>;
  try {
    result = await updateFiles({
      client,
      project: path,
      config,
      settings,
      packages: Object.keys(project.dependencies),
      current: current.value,
      next: next.value,
      getEarlier,
      getVersion,
      formatters,
      sides: { mine, new: newSide, isRetry, rest },
      getSide,
    });
  } catch (error) {
    controller.abort();
    if (!(error instanceof RequestError)) throw error;
    return error.failure;
  }
  if (!result.ok) return { ...result, notice };
  const updated = result.value;
  const { inWay: paths, conflicts } = updated;
  if (paths.length) {
    const files = paths.length > 1 ? "These files are" : "This file is";
    const message = `${files} in the way of a new file of ours: ${paths.join(", ")}.`;
    return { ok: false, code: "EXISTS", message, data: { paths }, notice };
  }

  const others = await planOtherFiles({
    project,
    config,
    settings,
    next: next.value,
    updated,
    formats: formatters.map(({ format }) => format),
  });
  const { normal, dev } = getPackages(updated.presentFiles, manifest);
  const problems =
    client === "cli"
      ? comparePackages(project, { ...normal, ...dev })
      : { missing: {}, tooOld: {} };
  const packages: PackageProblems = {
    missing: problems.missing,
    tooOld: { ...problems.tooOld, ...requirements.value },
  };
  const install = getInstallCommand({
    project,
    manifest,
    packages: { ...packages.missing, ...packages.tooOld },
  });
  if (!install.ok) return { ...install, notice };
  const plan: Plan = {
    project: path,
    items: [],
    from: config.version,
    to: next.value.version,
    latest: next.value.latest,
    css: config.css,
    folders: config.folders,
    write: [...updated.write, ...others.write],
    remove: updated.remove,
    kept: updated.kept,
    conflicts,
    needs: { ...manifest.requires, ...normal, ...dev },
    packages,
    install: install.value,
    notes: [...updated.notes, ...others.notes],
  };
  const tooOld = Object.entries(requirements.value);
  if (tooOld.length) {
    const names = tooOld.map(([name, range]) => `${name} ${range}`).join(", ");
    const message = `This project has a package that is too old. Our files need ${names}.`;
    return { ok: false, code: "PACKAGES", message, data: plan, notice };
  }
  const openConflicts = conflicts.filter(({ side }) => !side);
  if (openConflicts.length) {
    const count = openConflicts.length;
    const files = count > 1 ? `${count} files` : "1 file";
    const message = `The edits in ${files} do not fit the new version.`;
    const data = { ...plan, conflicts: openConflicts };
    return { ok: false, code: "CONFLICT", message, data, notice };
  }
  // Without it, `--dry-run` would show a plan that nobody can write.
  const failure = checkPlan(plan);
  if (failure) return { ...failure, notice };
  return { ok: true, value: plan, notice };
}

export const planUpdate: PlanUpdate = (options: PlanUpdateOptions) =>
  catchFileFailure(() => makePlan(options));
