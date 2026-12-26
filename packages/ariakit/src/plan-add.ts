import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { getOrigin } from "./api.ts";
import { checkPlan } from "./change-project.ts";
import { chooseConfig } from "./choose-config.ts";
import { CONFIG_FILE, formatConfig, parseConfig } from "./config.ts";
import { catchFileFailure } from "./file-failure.ts";
import { isInside, readTextFile } from "./files.ts";
import { createFileFormat } from "./format-files.ts";
import type { FileFormat } from "./format-files.ts";
import type { FindFormattersOptions } from "./format.ts";
import { getInstallCommand } from "./install-command.ts";
import { findFilesInWay, readOwnFiles } from "./own-files.ts";
import {
  anyRequirements,
  checkRanges,
  checkRequirements,
  comparePackages,
} from "./packages.ts";
import { getIds, placeFiles, placeIndexCss, placePath } from "./place-files.ts";
import { readProject } from "./project.ts";
import type { Project } from "./project.ts";
import type {
  AddOptions,
  Client,
  FileId,
  FilesAnswer,
  Item,
  Name,
  Plan,
  PlanAdd,
  PlanItem,
  ProjectConfig,
  Result,
} from "./protocol.ts";
import { getFiles } from "./requests.ts";
import { addStylesheetImport } from "./stylesheet.ts";

type Write = Plan["write"][number];

interface PlanFilesParams {
  project: Project;
  config: ProjectConfig;
  answer: FilesAnswer;
  /** The names of the examples whose files go into the project. */
  examples: Name[];
  /** Our files that the project has already. */
  ownFiles: ReturnType<typeof readOwnFiles>;
  fileFormat: FileFormat;
}

interface PlannedFiles {
  /** Also the files that do not change. */
  files: Write[];
  kept: string[];
  /** The files of somebody else that are in the way. */
  taken: string[];
}

function isExampleFile(id: FileId) {
  return id.startsWith("examples/");
}

/** Git can change the line ends on Windows, and this is no edit. */
function hasText(before: string | null, text: string) {
  return before?.replaceAll("\r\n", "\n") === text.replaceAll("\r\n", "\n");
}

/** Decides for each file of the answer if it is written. */
async function planFiles({
  project,
  config,
  answer,
  examples,
  ownFiles,
  fileFormat,
}: PlanFilesParams): Promise<PlannedFiles> {
  const { manifest } = answer;
  const { folders } = config;
  const placed = placeFiles({
    manifest,
    files: answer.files,
    folders,
    imports: config.imports,
    endings: config.endings,
    useClient: config.useClient,
    packages: Object.keys(project.dependencies),
    examples,
    existing: ownFiles,
  });
  const ids = new Map(
    getIds(answer.files)
      .filter((id) => !isExampleFile(id))
      .map((id) => [placePath({ id, manifest, folders }), id]),
  );
  const files: Write[] = [];
  const newFiles: Write[] = [];
  const kept: string[] = [];
  const placedFiles = Object.entries(placed).map(([path, text]) => {
    const before = readTextFile(join(project.path, path));
    return { path, text, before };
  });
  // A file from before the project had a formatter still has our own format.
  const formatted = await fileFormat.format(
    placedFiles.filter(({ text, before }) => !hasText(before, text)),
  );
  // In parallel, because each text can start a process.
  const plannedFiles = placedFiles.map(async ({ path, text, before }) => {
    const newText = formatted.get(path) ?? text;
    const isSame =
      hasText(before, newText) ||
      (await fileFormat.isFormatted({ path, text, before }));
    return { path, text: isSame && before != null ? before : newText, before };
  });
  for (const file of await Promise.all(plannedFiles)) {
    const { path, text } = file;
    const isThere = existsSync(join(project.path, path));
    const id = ids.get(path);
    if (id && !(isThere && config.files.includes(id))) {
      newFiles.push(file);
    } else if (isThere && file.before !== text) {
      kept.push(path);
      continue;
    }
    files.push(file);
  }
  return { files, kept, taken: findFilesInWay(project.path, newFiles) };
}

/** Plans the two stylesheets and `ariakit.json`. */
async function planSettings(
  {
    project,
    config,
    answer,
    ownFiles,
    fileFormat,
  }: Omit<PlanFilesParams, "examples">,
  taken: string[],
): Promise<Result<Write[]>> {
  const { manifest, files } = answer;
  const { folders } = config;
  const newIds = getIds(files).filter((id) => !isExampleFile(id));
  const ids = [...new Set([...config.files, ...newIds])].sort();
  // Without the file, an import of its styles would break the stylesheet.
  const existingIds = ids.filter(
    (id) => newIds.includes(id) || Object.hasOwn(ownFiles, id),
  );
  const readFile = (path: string) => readTextFile(join(project.path, path));

  const indexPath = posix.join(posix.normalize(folders.styles), "index.css");
  const index = readFile(indexPath);
  if (index != null && !project.config) {
    taken.push(indexPath);
  }
  const indexText = placeIndexCss({
    manifest,
    files: existingIds,
    folders,
    existing: index ?? undefined,
  });

  // The file would import itself, and the app would get none of our styles.
  if (project.config && posix.normalize(config.css) === indexPath) {
    const message = `${CONFIG_FILE} has ${config.css} as the stylesheet, but this is a file of ours. Change "css" to the stylesheet that your app loads.`;
    return { ok: false, code: "CONFIG", message };
  }
  const css = readFile(config.css);
  if (css == null) {
    const message = `${CONFIG_FILE} has ${config.css} as the stylesheet, but this file is not there.`;
    return { ok: false, code: "CONFIG", message };
  }
  const newCss = addStylesheetImport({
    css,
    path: config.css,
    target: indexPath,
  });

  const { configText: configBefore } = project;
  // A file that is not there gets the text of this version now.
  const pins = Object.entries(config.pinned ?? {});
  const pinned = Object.fromEntries(
    pins.filter(([id]) => Object.hasOwn(ownFiles, id)),
  );
  // A formatter can have another format, so only a new list is a change.
  const isConfigSame =
    configBefore != null &&
    ids.every((id) => config.files.includes(id)) &&
    pins.every(([id]) => Object.hasOwn(pinned, id));
  const configText = isConfigSame
    ? configBefore
    : formatConfig({ ...config, files: ids, pinned });

  // The options of a formatter can allow what we cannot read, such as a comma
  // after the last value.
  const canRead = (text: string) => parseConfig(text).ok;

  // The stylesheet is a file of the person, so it gets no other format.
  const newTexts = await fileFormat.format([
    { path: indexPath, text: indexText, before: index },
    ...(isConfigSame ? [] : [{ path: CONFIG_FILE, text: configText, canRead }]),
  ]);
  const getText = (path: string, text: string) => newTexts.get(path) ?? text;

  const value = [
    { path: indexPath, text: getText(indexPath, indexText), before: index },
    { path: config.css, text: newCss, before: css },
    {
      path: CONFIG_FILE,
      text: getText(CONFIG_FILE, configText),
      before: configBefore,
    },
  ];
  return { ok: true, value };
}

/**
 * Whether the answer to `ui/*` leaves out a component, without Ariakit Plus.
 */
function isLeftOut({ files }: FilesAnswer, item: Item) {
  return item.type === "component" && item.files.some((id) => !files[id]);
}

function getItems(answer: FilesAnswer, config: ProjectConfig): PlanItem[] {
  const { manifest, files } = answer;
  const items = Object.entries(manifest.items).filter(
    ([, item]) => !isLeftOut(answer, item),
  );
  return items.map(([name, item]) => {
    // Without the file, the example is not a part of this project.
    const hasExample = item.type === "example" && !!files[item.entry];
    const licenses = item.files
      .filter((id) => files[id] != null)
      .map((id) => manifest.files[id]?.license);
    const { folders } = config;
    return {
      name,
      license: licenses.includes("Ariakit Plus") ? "Ariakit Plus" : "MIT",
      url: item.url && new URL(item.url, getOrigin()).href,
      example: hasExample
        ? placePath({ id: item.entry, manifest, folders, example: name })
        : undefined,
    };
  });
}

function getPlusNotes(answer: FilesAnswer): Plan["notes"] {
  const names = Object.entries(answer.manifest.items).flatMap(([name, item]) =>
    isLeftOut(answer, item) ? name : [],
  );
  if (!names.length) return [];
  const [verb, rest] =
    names.length === 1 ? ["needs", "it is"] : ["need", "they are"];
  const message = `${names.join(", ")} ${verb} Ariakit Plus, so ${rest} left out.`;
  return [{ code: "PLUS", message }];
}

function getNotes({ manifest, files }: FilesAnswer, project: Project) {
  const messages = Object.values(manifest.items).flatMap(({ note, entry }) => {
    if (!note) return [];
    // The note is about a file that the project does not get.
    if (!files[entry]) return [];
    const isNext = Object.hasOwn(project.dependencies, "next");
    return (isNext && note.next) || note.any;
  });
  return [...new Set(messages)].map(
    (message) => ({ code: "NOTE", message }) as const,
  );
}

/**
 * What the project must install. An agent compares and installs the packages
 * itself, with `Plan.needs`.
 */
function checkPackages(
  client: Client,
  project: Project,
  manifest: FilesAnswer["manifest"],
): Result<Pick<Plan, "packages" | "install">> {
  if (client === "mcp") {
    const packages = { missing: {}, tooOld: {} };
    return { ok: true, value: { packages, install: null } };
  }
  const requirements = checkRequirements(project, manifest.requires);
  if (!requirements.ok) return requirements;
  const { missing, tooOld } = comparePackages(project, manifest.packages);
  const packages = { missing, tooOld: { ...requirements.value, ...tooOld } };
  const install = getInstallCommand({
    project,
    manifest,
    packages: { ...packages.missing, ...packages.tooOld },
  });
  if (!install.ok) return install;
  return { ok: true, value: { packages, install: install.value } };
}

export interface PlanAddOptions
  extends AddOptions, Pick<FindFormattersOptions, "onFormat"> {}

async function makePlan({
  client,
  names,
  project: path,
  css,
  folders,
  imports,
  useClient,
  signal,
  onFormat,
}: PlanAddOptions): ReturnType<PlanAdd> {
  const projectResult = readProject(path, client);
  if (!projectResult.ok) return projectResult;
  const project = projectResult.value;
  if (client === "cli") {
    // Nobody should sign in first, only to read then that this is missing.
    const requirements = checkRequirements(project, anyRequirements);
    if (!requirements.ok) return requirements;
  }
  const files = await getFiles({
    client,
    names,
    version: project.config?.version,
    examples: client === "cli",
    signal,
  });
  if (!files.ok) return files;
  const { value: answer, notice } = files;
  const { manifest } = answer;

  const wrongRange = checkRanges(manifest);
  if (wrongRange) return { ...wrongRange, notice };
  const packages = checkPackages(client, project, manifest);
  if (!packages.ok) return { ...packages, notice };
  const ownIds = Object.values(manifest.items).flatMap(({ own }) => own);
  const newFiles = getIds(answer.files).sort(
    (a, b) => Number(ownIds.includes(b)) - Number(ownIds.includes(a)),
  );
  const chosen = chooseConfig({
    client,
    project,
    manifest,
    newFiles,
    css,
    folders,
    imports,
    useClient,
  });
  if (!chosen.ok) return { ...chosen, notice };
  const { config, notes } = chosen.value;

  const items = getItems(answer, config);
  const examples = items.filter((item) => item.example).map(({ name }) => name);
  const ownFiles = readOwnFiles(project.path, config, manifest);
  const fileFormat = createFileFormat(project.path, {
    client,
    signal,
    onFormat,
  });
  const params = { project, config, answer, ownFiles, fileFormat };
  const planned = await planFiles({ ...params, examples });
  const { taken, kept } = planned;
  const settings = await planSettings(params, taken);
  if (!settings.ok) return { ...settings, notice };
  const write = [...planned.files, ...settings.value];
  const outside = write.find((file) => !isInside(project.path, file.path));
  if (outside) {
    const message = `${outside.path} leads out of the project.`;
    return { ok: false, code: "CONFIG", message, notice };
  }
  if (taken.length) {
    const paths = [...new Set(taken)].sort();
    const message = `These files are in the way of ours: ${paths.join(", ")}.`;
    return { ok: false, code: "EXISTS", message, data: { paths }, notice };
  }

  const changed = write.filter((file) => file.text !== file.before);
  const formatMessage = fileFormat.getMessage(
    changed.map(({ path }) => path).filter((path) => path !== config.css),
  );
  const plan: Plan = {
    project: project.path,
    items,
    from: project.config?.version ?? null,
    to: manifest.version,
    latest: answer.latest,
    css: config.css,
    folders: config.folders,
    write: changed,
    remove: [],
    kept,
    conflicts: [],
    needs: { ...manifest.requires, ...manifest.packages },
    ...packages.value,
    notes: [
      ...notes,
      ...getPlusNotes(answer),
      ...getNotes(answer, project),
      ...(formatMessage
        ? [{ code: "FORMAT", message: formatMessage } as const]
        : []),
    ],
  };
  const oldNames = Object.keys(plan.packages.tooOld);
  if (oldNames.length) {
    const message = `These packages are too old for our files: ${oldNames.join(", ")}.`;
    return { ok: false, code: "PACKAGES", message, data: plan, notice };
  }
  // So that `--dry-run` only shows a plan that can be written.
  const failure = checkPlan(plan);
  if (failure) return { ...failure, notice };
  return { ok: true, value: plan, notice };
}

/** Plans everything that `add` does, and changes nothing. */
export function planAdd(options: PlanAddOptions) {
  return catchFileFailure(() => makePlan(options));
}
