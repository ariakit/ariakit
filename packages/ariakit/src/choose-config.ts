import { existsSync, readdirSync } from "node:fs";
import { join, posix } from "node:path";
import { hasEqualFolders, normalizeFolder } from "./config.ts";
import type { Project } from "./project.ts";
import type {
  AddOptions,
  FileId,
  Folders,
  Manifest,
  Plan,
  ProjectConfig,
  Result,
} from "./protocol.ts";
import { DEFAULT_COMPONENTS, kinds, projectPathSchema } from "./protocol.ts";
import type { ImportConfig } from "./source.ts";
import { getStylesheet } from "./stylesheet.ts";
import { getEndings } from "./tsconfig.ts";

export interface ChooseConfigParams extends Pick<
  AddOptions,
  "css" | "folders"
> {
  project: Project;
  /**
   * The version of a project without `ariakit.json`. `files` has all component
   * files of the version, also those that nobody asked for.
   */
  manifest: Pick<Manifest, "version" | "files">;
}

export interface ChosenConfig {
  config: ProjectConfig;
  notes: Plan["notes"];
}

/** The places where projects have a `components` folder. */
const componentsFolders = [
  "src/components",
  "components",
  "app/components",
  "src/app/components",
  // Laravel.
  "resources/js/components",
];

function getDefaultComponents({ path, framework }: Project) {
  if (framework !== "next" && framework !== "other") {
    return DEFAULT_COMPONENTS[framework];
  }
  // These two have a `src` folder only sometimes.
  return existsSync(join(path, "src")) ? "src/components" : "components";
}

function getComponentsFolder(project: Project) {
  const folder = getDefaultComponents(project);
  const folders = [folder, ...componentsFolders];
  return folders.find((path) => existsSync(join(project.path, path))) ?? folder;
}

/** The name of a file without its endings: `button` for `button.styles.ts`. */
function getStem(name: string) {
  return name.split(".")[0] ?? name;
}

/**
 * The files in a folder that would get in the way of ours. It looks for all
 * files of the version, because a later `add` can bring each of them.
 */
function findSameNames(folder: string, files: FileId[]) {
  if (!existsSync(folder)) return [];
  const names = new Set(["index.css"]);
  const stems = new Set<string>();
  for (const id of files) {
    const name = posix.basename(id);
    if (id.startsWith("styles/")) {
      names.add(name);
    }
    if (id.startsWith("components/")) {
      stems.add(getStem(name));
    }
  }
  return readdirSync(folder)
    .filter((file) => {
      // Some file systems ignore the case.
      const name = file.toLowerCase();
      if (names.has(name)) return true;
      // A folder `button` counts too: our `button.tsx` would win over it in the
      // import `./button`.
      return !name.endsWith(".css") && stems.has(getStem(name));
    })
    .sort();
}

/** Says what is wrong with the paths that a person chose. */
function getPathProblem({ css, folders }: Pick<AddOptions, "css" | "folders">) {
  const paths = { css, ...folders };
  for (const [name, path] of Object.entries(paths)) {
    if (path == null) continue;
    const result = projectPathSchema.safeParse(path);
    if (result.success) continue;
    return `The path for ${name} is wrong: ${path}. ${result.error.issues[0]?.message}.`;
  }
  return;
}

/** Says which path of the person is not the one in `ariakit.json`. */
function getDifference(
  config: ProjectConfig,
  { css, folders }: Pick<AddOptions, "css" | "folders">,
) {
  if (css != null && posix.normalize(css) !== posix.normalize(config.css)) {
    return `ariakit.json already has ${config.css} as the stylesheet.`;
  }
  for (const kind of kinds) {
    const path = folders?.[kind];
    if (path == null) continue;
    if (normalizeFolder(path) === normalizeFolder(config.folders[kind])) {
      continue;
    }
    return `ariakit.json already has ${config.folders[kind]} as the folder for ${kind}.`;
  }
  return;
}

/** The folders of a first `add`, with the ones that the person chose. */
function chooseFolders({
  project,
  manifest,
  folders = {},
}: ChooseConfigParams): {
  folders: Folders;
  notes: Plan["notes"];
} {
  const notes: Plan["notes"] = [];
  const base = getComponentsFolder(project);
  const getFolder = () => {
    const folder = `${base}/ui`;
    // The keys of a record are strings for TypeScript.
    const files = Object.keys(manifest.files) as FileId[];
    const sameNames = findSameNames(join(project.path, folder), files);
    if (!sameNames.length) return folder;
    const other = `${base}/ariakit`;
    const message = `${folder} already has ${sameNames.join(", ")}, so our files go into ${other}.`;
    notes.push({ code: "FOLDER", path: other, message });
    return other;
  };
  const components = folders.components ?? getFolder();
  const chosen: Folders = {
    examples: folders.examples ?? base,
    components,
    styles: folders.styles ?? components,
    utils: folders.utils ?? posix.join(components, "utils"),
  };
  for (const kind of kinds) {
    chosen[kind] = normalizeFolder(chosen[kind]);
  }
  return { folders: chosen, notes };
}

/** What the imports of our files need. */
export interface ChosenImports extends ImportConfig {
  notes: Plan["notes"];
}

/**
 * The part of the settings for a first `add` that needs no stylesheet. So the
 * docs of an example can show its imports in each project.
 */
export function chooseImports(params: ChooseConfigParams): ChosenImports {
  const { path, dependencies } = params.project;
  const { folders, notes } = chooseFolders(params);
  return {
    folders,
    endings: getEndings(path, folders.components),
    client: Object.hasOwn(dependencies, "next"),
    notes,
  };
}

/**
 * The settings for an `add`: the ones in `ariakit.json`, or new ones for a
 * project without it.
 */
export function chooseConfig(params: ChooseConfigParams): Result<ChosenConfig> {
  const { project, manifest, css } = params;
  const pathProblem = getPathProblem(params);
  if (pathProblem) {
    return { ok: false, code: "REQUEST", message: pathProblem };
  }
  if (project.config) {
    const message = getDifference(project.config, params);
    if (message) return { ok: false, code: "CONFIG", message };
    return { ok: true, value: { config: project.config, notes: [] } };
  }
  const { notes, ...imports } = chooseImports(params);
  if (hasEqualFolders(imports.folders)) {
    const message = "The components and the utils need two folders.";
    return { ok: false, code: "REQUEST", message };
  }
  const stylesheet = getStylesheet(project.path, css);
  if (!stylesheet.ok) return stylesheet;
  const config: ProjectConfig = {
    format: 1,
    version: manifest.version,
    css: stylesheet.value,
    earlier: [],
    ...imports,
    files: [],
  };
  return { ok: true, value: { config, notes } };
}
