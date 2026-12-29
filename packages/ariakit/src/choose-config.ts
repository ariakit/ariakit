import { existsSync, readdirSync } from "node:fs";
import { join, posix } from "node:path";
import type { Model } from "./compose/model.ts";
import { normalizeFolder } from "./config.ts";
import { getMissingFailure } from "./packages.ts";
import { findMonorepoPackages } from "./project.ts";
import type { Project } from "./project.ts";
import type {
  AddOptions,
  Client,
  Folders,
  Plan,
  ProjectConfig,
  Result,
} from "./protocol.ts";
import {
  DEFAULT_COMPONENTS,
  folderKinds,
  importPathSchema,
  projectPathSchema,
} from "./protocol.ts";
import type { ImportConfig } from "./source.ts";
import { getStylesheet } from "./stylesheet.ts";
import { getEndings } from "./tsconfig.ts";

export interface ChooseConfigParams extends Pick<
  AddOptions,
  "css" | "folders" | "imports" | "useClient"
> {
  project: Project;
  /** The program that asks, the command line without it. */
  client?: Client;
  /** The version of a project without `ariakit.json`. */
  version: string;
  /** Names all files that a later `add` can bring. */
  model: Pick<Model, "modules" | "css">;
  /**
   * The names of the components that this `add` brings, for the note about
   * another folder.
   */
  components?: string[];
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

/** The name of a file without its endings: `button` for `button.test.tsx`. */
function getStem(name: string) {
  return name.split(".")[0] ?? name;
}

/**
 * The files in a folder that would get in the way of ours. It looks for all
 * files of the version, because a later `add` can bring each of them.
 */
function findSameNames(
  folder: string,
  { modules, css }: ChooseConfigParams["model"],
) {
  if (!existsSync(folder)) return [];
  const styles = new Set(css.map(({ file }) => file));
  // The helpers of all components are in the last two.
  const stems = new Set([
    ...modules
      .filter((module) => /^(?:components|styles)\//.test(module))
      .map((module) => getStem(posix.basename(module))),
    "ui",
    "hooks",
  ]);
  return readdirSync(folder)
    .filter((file) => {
      // Some file systems ignore the case.
      const name = file.toLowerCase();
      // A folder `button` counts too: our `button.tsx` would win over it in the
      // import `./button`.
      return name.endsWith(".css")
        ? styles.has(name)
        : stems.has(getStem(name));
    })
    .sort();
}

interface FolderMessageParams {
  /** The folder that has the files of the person, such as `components/ui`. */
  folder: string;
  /** The folder for our files, which is next to the other one. */
  other: string;
  sameNames: string[];
  /** As in `ChooseConfigParams`. */
  components: string[];
}

/**
 * Says why our files go into another folder, and how to use them in place of
 * the ones that are there.
 */
function getFolderMessage(params: FolderMessageParams) {
  const { folder, other, sameNames, components } = params;
  const files = sameNames.filter((name) => !name.endsWith(".css"));
  const replaced = components.flatMap((component) =>
    files.filter((name) => getStem(name.toLowerCase()) === component),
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
  // next to the one of the person may need their own version.
  const stem = getStem(example);
  const from = `${posix.basename(folder)}/${stem}`;
  const to = `${posix.basename(other)}/${stem.toLowerCase()}`;
  return `${reason} To use ours in place of yours, change your imports outside of ${folder}, such as ${from} to ${to}. Some props differ, so run your type check after that.`;
}

type ChosenPaths = Pick<AddOptions, "css" | "folders" | "imports">;

interface ChosenOptions extends ChosenPaths, Pick<AddOptions, "useClient"> {}

/** Says what is wrong with the paths that a person chose. */
function getPathProblem({ css, folders, imports }: ChosenPaths) {
  const paths = { css, ...folders };
  for (const [name, path] of Object.entries(paths)) {
    if (path == null) continue;
    const result = projectPathSchema.safeParse(path);
    if (result.success) continue;
    return `The path for ${name} is wrong: ${path}. ${result.error.issues[0]?.message}.`;
  }
  for (const [name, path] of Object.entries(imports ?? {})) {
    if (path == null) continue;
    const result = importPathSchema.safeParse(path);
    if (result.success) continue;
    return `The import path for ${name} is wrong: ${path}. ${result.error.issues[0]?.message}.`;
  }
  return;
}

/** Says what to do for another value of `useClient`. */
function getClientChange(useClient: boolean) {
  // An update sees a file with other first lines than ours as one that the
  // person changed.
  if (!useClient) {
    return 'and remove the line "use client"; and the empty line after it from our files';
  }
  return 'and start our .tsx files, hooks.ts, and each file of ours that imports one of them with the line "use client"; and an empty line';
}

/** Says which option of the person is not the one in `ariakit.json`. */
function getDifference(
  config: ProjectConfig,
  { css, folders, imports, useClient }: ChosenOptions,
) {
  if (css != null && posix.normalize(css) !== posix.normalize(config.css)) {
    return `ariakit.json already has ${config.css} as the stylesheet.`;
  }
  for (const kind of folderKinds) {
    const path = folders?.[kind];
    if (path == null) continue;
    if (normalizeFolder(path) === normalizeFolder(config.folders[kind])) {
      continue;
    }
    return `ariakit.json already has ${config.folders[kind]} as the folder for ${kind}.`;
  }
  const path = imports?.components;
  const current = config.imports?.components;
  if (path != null && current == null) {
    return "ariakit.json already has relative imports for components.";
  }
  if (
    path != null &&
    normalizeFolder(path) !== normalizeFolder(current ?? "")
  ) {
    return `ariakit.json already has ${current} as the import path for components. To change it, write ${path} there, and replace ${current} in your code.`;
  }
  if (useClient != null && useClient !== config.useClient) {
    return `ariakit.json already has ${config.useClient} for useClient. To change it, write ${useClient} there, ${getClientChange(useClient)}.`;
  }
  return;
}

/**
 * The folder for the examples when an agent chose the one for the components.
 * The MCP server writes no example, so it does not ask for this folder. A later
 * command in the terminal uses it.
 */
function getFolderAround(components: string) {
  const folder = posix.dirname(normalizeFolder(components));
  return folder === "." ? components : folder;
}

/** The folders of a first `add`, with the ones that the person chose. */
function chooseFolders({
  client,
  project,
  model,
  components: names = [],
  folders = {},
}: ChooseConfigParams): {
  folders: Folders;
  notes: Plan["notes"];
} {
  const notes: Plan["notes"] = [];
  const base =
    client === "mcp" && folders.components
      ? getFolderAround(folders.components)
      : getComponentsFolder(project);
  const getFolder = () => {
    const folder = `${base}/ui`;
    const sameNames = findSameNames(join(project.path, folder), model);
    if (!sameNames.length) return folder;
    const other = `${base}/ariakit`;
    const params = { folder, other, sameNames, components: names };
    const message = getFolderMessage(params);
    notes.push({ code: "FOLDER", path: other, message });
    return other;
  };
  const components = folders.components ?? getFolder();
  const chosen: Folders = {
    examples: folders.examples ?? base,
    components,
    styles: folders.styles ?? components,
  };
  for (const kind of folderKinds) {
    chosen[kind] = normalizeFolder(chosen[kind]);
  }
  return { folders: chosen, notes };
}

/**
 * Whether our files start with "use client". Without an answer of the person,
 * an app with Next.js in the monorepo decides, because it can use the files of
 * this project. An agent looks for such an app itself.
 */
function chooseUseClient({
  client = "cli",
  project: { path, dependencies },
  useClient,
}: ChooseConfigParams): Pick<ChosenImports, "useClient" | "notes"> {
  const isNext = Object.hasOwn(dependencies, "next");
  if (useClient != null || isNext || client !== "cli") {
    return { useClient: useClient ?? isNext, notes: [] };
  }
  const [app] = findMonorepoPackages(path, "next");
  if (!app) {
    return { useClient: false, notes: [] };
  }
  const name = app.name === "." ? "the root of the monorepo" : app.name;
  const message = `The files that need it start with "use client", because ${name} uses Next.js.`;
  return { useClient: true, notes: [{ code: "CLIENT", message }] };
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
  const { folders, notes } = chooseFolders(params);
  const { useClient, notes: clientNotes } = chooseUseClient(params);
  const path = params.imports?.components;
  return {
    folders,
    ...(path != null && { imports: { components: normalizeFolder(path) } }),
    endings: getEndings(params.project.path, folders.components),
    useClient,
    notes: [...notes, ...clientNotes],
  };
}

/**
 * The failure of an app that has Tailwind CSS only from another package of the
 * monorepo. npm installs the packages of all of them at the root, so the check
 * of the packages finds it there.
 */
function getSharedTailwindFailure({ project, css }: ChooseConfigParams) {
  if (css != null) return;
  if (Object.hasOwn(project.dependencies, "tailwindcss")) return;
  const failure = getMissingFailure(project, ["tailwindcss"]);
  if (!failure.data.packages) return;
  const message =
    "No stylesheet of this project imports Tailwind CSS. If one gets it from another package, name it with --css.";
  return { ...failure, message };
}

/**
 * The settings for an `add`: the ones in `ariakit.json`, or new ones for a
 * project without it.
 */
export function chooseConfig(params: ChooseConfigParams): Result<ChosenConfig> {
  const { client, project, version, css, folders, imports } = params;
  const pathProblem = getPathProblem(params);
  if (pathProblem) {
    return { ok: false, code: "REQUEST", message: pathProblem };
  }
  if (project.config) {
    const message = getDifference(project.config, params);
    if (message) return { ok: false, code: "CONFIG", message };
    return { ok: true, value: { config: project.config, notes: [] } };
  }
  // We would choose the folder, and then the import could lead to the files of
  // the person in another one.
  if (imports?.components && !folders?.components) {
    const message =
      "The import path for components needs a folder. Choose the folder for components too.";
    return { ok: false, code: "REQUEST", message };
  }
  const { notes, ...chosen } = chooseImports(params);
  const stylesheet = getStylesheet(project.path, css, client);
  if (!stylesheet.ok) {
    const isMissing =
      stylesheet.code === "CSS" && !stylesheet.data.found.length;
    return (isMissing && getSharedTailwindFailure(params)) || stylesheet;
  }
  const config: ProjectConfig = {
    format: 1,
    version,
    css: stylesheet.value,
    ...chosen,
    components: [],
  };
  return { ok: true, value: { config, notes } };
}
