import { existsSync } from "node:fs";
import { join } from "node:path";
import { getOrigin } from "./api.ts";
import { checkPlan } from "./change-project.ts";
import { chooseConfig } from "./choose-config.ts";
import type { Model } from "./compose/model.ts";
import { catchFileFailure } from "./file-failure.ts";
import { isInside, readTextFile } from "./files.ts";
import { createFileFormat } from "./format-files.ts";
import type { FileFormat } from "./format-files.ts";
import type { FindFormattersOptions } from "./format.ts";
import { getModel } from "./get-model.ts";
import { getInstallCommand } from "./install-command.ts";
import { findFilesInWay } from "./own-files.ts";
import {
  anyRequirements,
  checkRanges,
  checkRequirements,
  comparePackages,
} from "./packages.ts";
import { getIds, placeFiles, placePath } from "./place-files.ts";
import { getComponentNames, planComposed } from "./plan-composed.ts";
import { readProject } from "./project.ts";
import type { Project } from "./project.ts";
import type {
  AddOptions,
  Client,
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

type Write = Plan["write"][number];

interface PlanExamplesParams {
  project: Project;
  config: ProjectConfig;
  /** The examples as this project needs them, with their helpers. */
  answer: Pick<FilesAnswer, "manifest" | "files">;
  /** The names of the examples whose files go into the project. */
  examples: Name[];
  fileFormat: FileFormat;
}

interface PlannedExamples {
  /** Also the files that do not change. */
  files: Write[];
  kept: string[];
  /** The files of somebody else that are in the way. */
  taken: string[];
}

/** Git can change the line ends on Windows, and this is no edit. */
function hasText(before: string | null, text: string) {
  return before?.replaceAll("\r\n", "\n") === text.replaceAll("\r\n", "\n");
}

/** Decides for each file of the examples if it is written. */
async function planExamples({
  project,
  config,
  answer: { manifest, files: texts },
  examples,
  fileFormat,
}: PlanExamplesParams): Promise<PlannedExamples> {
  const placed = placeFiles({
    manifest,
    files: texts,
    folders: config.folders,
    imports: config.imports,
    endings: config.endings,
    useClient: config.useClient,
    packages: Object.keys(project.dependencies),
    examples,
  });
  // A helper for the server comes with an example.
  const helperPaths = new Set(
    getIds(texts)
      .filter((id) => !id.startsWith("examples/"))
      .map((id) => placePath({ id, manifest, folders: config.folders })),
  );
  const files: Write[] = [];
  const newFiles: Write[] = [];
  const kept: string[] = [];
  const placedFiles = Object.entries(placed).map(([path, text]) => {
    const before = readTextFile(join(project.path, path));
    return { path, text, before };
  });
  const formatted = await fileFormat.format(
    placedFiles.filter(({ text, before }) => !hasText(before, text)),
  );
  // In parallel, because each text can start a process.
  const plannedFiles = placedFiles.map(async ({ path, text, before }) => {
    const newText = formatted.get(path) ?? text;
    if (before == null) return { path, text: newText, before };
    const isSame =
      hasText(before, newText) ||
      (await fileFormat.isFormatted({ path, text, before }));
    return { path, text: isSame ? before : newText, before };
  });
  for (const file of await Promise.all(plannedFiles)) {
    const { path, text, before } = file;
    const isThere = existsSync(join(project.path, path));
    // After the first `add`, a helper that is there belongs to the person, as
    // the example.
    if (helperPaths.has(path) && !(isThere && project.config)) {
      newFiles.push(file);
    } else if (isThere && before !== text) {
      kept.push(path);
      continue;
    }
    files.push(file);
  }
  return { files, kept, taken: findFilesInWay(project.path, newFiles) };
}

/**
 * Whether the answer to `ui/*` leaves out a component, without Ariakit Plus.
 */
function isLeftOut(model: Model, name: Name, { type }: Item) {
  if (type !== "component") return false;
  return !model.components.includes(name.replace(/^ui\//, ""));
}

function getItems(
  { manifest, files }: FilesAnswer,
  model: Model,
  { folders }: ProjectConfig,
): PlanItem[] {
  const items = Object.entries(manifest.items).filter(
    ([name, item]) => !isLeftOut(model, name, item),
  );
  return items.map(([name, item]) => {
    const { type, own, entry, url } = item;
    // Without the file, the example is not a part of this project.
    const hasExample = type === "example" && files[entry] != null;
    const imports = own.flatMap((id) =>
      Object.values(manifest.files[id]?.imports ?? {}),
    );
    const ids =
      type === "component" || hasExample ? [...own, ...imports] : imports;
    const isPlus = ids.some(
      (id) => manifest.files[id]?.license === "Ariakit Plus",
    );
    return {
      name,
      license: isPlus ? "Ariakit Plus" : "MIT",
      url: url && new URL(url, getOrigin()).href,
      example: hasExample
        ? placePath({ id: entry, manifest, folders, example: name })
        : undefined,
    };
  });
}

function getPlusNotes({ manifest }: FilesAnswer, model: Model): Plan["notes"] {
  const names = Object.entries(manifest.items).flatMap(([name, item]) =>
    isLeftOut(model, name, item) ? name : [],
  );
  if (!names.length) return [];
  const [verb, rest] =
    names.length === 1 ? ["needs", "it is"] : ["need", "they are"];
  const message = `${names.join(", ")} ${verb} Ariakit Plus, so ${rest} left out.`;
  return [{ code: "PLUS", message }];
}

function getNotes({ manifest, files }: FilesAnswer, project: Project) {
  const messages = Object.values(manifest.items).flatMap(({ note, entry }) => {
    // The note is about a file that the project does not get.
    if (!note || files[entry] == null) return [];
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

/** The manifest with only these files, and with the packages that they need. */
function getNeeded(
  manifest: FilesAnswer["manifest"],
  files: FilesAnswer["manifest"]["files"],
): FilesAnswer["manifest"] {
  const names = Object.values(files).flatMap(
    ({ packages = [], devPackages = [] }) => [...packages, ...devPackages],
  );
  const packages = Object.fromEntries(
    [...new Set(names)].sort().flatMap((name) => {
      const range = manifest.packages[name];
      return range ? [[name, range]] : [];
    }),
  );
  return { ...manifest, files, packages };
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
  edited,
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
  // Before the stylesheet, because an old Tailwind CSS has another import. The
  // packages of our files are known only at the end.
  const required = checkPackages(client, project, getNeeded(manifest, {}));
  if (!required.ok) return { ...required, notice };
  const modelResult = await getModel({ client, manifest, signal });
  if (!modelResult.ok) return { ...modelResult, notice };
  const { value: model } = modelResult;
  const chosen = chooseConfig({
    client,
    project,
    version: manifest.version,
    model,
    components: getComponentNames(answer, model),
    css,
    folders,
    imports,
    useClient,
  });
  if (!chosen.ok) return { ...chosen, notice };
  const { config, notes } = chosen.value;

  const fileFormat = createFileFormat(project.path, {
    client,
    signal,
    onFormat,
  });
  const composed = await planComposed({
    client,
    project,
    config,
    answer,
    model,
    fileFormat,
    edited,
  });
  if (!composed.ok) return { ...composed, notice };
  const { examples } = composed.value;
  const items = getItems(answer, model, config);
  const planned = await planExamples({
    project,
    config,
    answer: examples,
    examples: items.filter((item) => item.example).map(({ name }) => name),
    fileFormat,
  });
  const taken = [...planned.taken, ...composed.value.taken];
  const kept = [...planned.kept, ...composed.value.kept];
  const write = [...planned.files, ...composed.value.write];
  const exampleInfos = getIds(examples.files).flatMap((id) => {
    const info = examples.manifest.files[id];
    return info ? [[id, info] as const] : [];
  });
  const needed = getNeeded(manifest, {
    ...composed.value.manifest.files,
    ...Object.fromEntries(exampleInfos),
  });
  const packages = checkPackages(client, project, needed);
  if (!packages.ok) return { ...packages, notice };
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
    remove: composed.value.remove,
    kept,
    conflicts: [],
    needs: { ...needed.requires, ...needed.packages },
    ...packages.value,
    notes: [
      ...notes,
      ...composed.value.notes,
      ...getPlusNotes(answer, model),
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
