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
  /**
   * The files that this `add` brings, for the note about another folder. The
   * ones of a component that the person named come first.
   */
  newFiles?: FileId[];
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

/** The names of our components, such as `button` for `button.styles.ts`. */
function getComponentStems(files: FileId[]) {
  const components = files.filter((id) => id.startsWith("components/"));
  return new Set(components.map((id) => getStem(posix.basename(id))));
}

/**
 * The files in a folder that would get in the way of ours. It looks for all
 * files of the version, because a later `add` can bring each of them.
 */
function findSameNames(folder: string, files: FileId[]) {
  if (!existsSync(folder)) return [];
  const names = new Set(["index.css"]);
  const stems = getComponentStems(files);
  for (const id of files) {
    if (!id.startsWith("styles/")) continue;
    names.add(posix.basename(id));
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

interface FolderMessageParams {
  /** The folder that has the files of the person, such as `components/ui`. */
  folder: string;
  /** The folder for our files, which is next to the other one. */
  other: string;
  sameNames: string[];
  newFiles: FileId[];
}

/**
 * Says why our files go into another folder, and how to use them in place of
 * the ones that are there.
 */
function getFolderMessage(params: FolderMessageParams) {
  const { folder, other, sameNames, newFiles } = params;
  // Many components bring only the style recipe of another one, such as
  // `button.styles.ts`, and then there is no component to import.
  const components = newFiles.filter((id) => id.endsWith(".tsx"));
  const files = sameNames.filter((name) => !name.endsWith(".css"));
  const replaced = [...getComponentStems(components)].flatMap((stem) =>
    files.filter((name) => getStem(name.toLowerCase()) === stem),
  );
  // The names of this `add` come first, because a project can have many more.
  const names = [...new Set([...replaced, ...sameNames])];
  const list = names.slice(0, 3);
  if (names.length > list.length) {
    list.push(`and ${names.length - list.length} more`);
  }
  const reason = `${folder} already has ${list.join(", ")}, so our files go into ${other}.`;
  const [example] = replaced;
  if (!example) return reason;
  // An import has an alias or a relative path before these two names. The files
  // next to the one of the person can need their own version.
  const stem = getStem(example);
  const from = `${posix.basename(folder)}/${stem}`;
  const to = `${posix.basename(other)}/${stem.toLowerCase()}`;
  return `${reason} To use ours in place of yours, change your imports outside of ${folder}, such as ${from} to ${to}. Some props differ, so run your type check after that.`;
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
  newFiles = [],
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
    const message = getFolderMessage({ folder, other, sameNames, newFiles });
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
