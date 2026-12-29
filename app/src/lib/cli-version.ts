/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { basename, dirname, join, posix, relative } from "node:path";
import type { Model } from "ariakit/compose/model";
import { placeFiles, placePath } from "ariakit/place-files";
import { manifestSchema, nameSchema } from "ariakit/protocol";
import type {
  FileId,
  FileInfo,
  Folders,
  GoneNames,
  Item,
  Manifest,
  ModelHashes,
  Name,
  VersionDocs,
  VersionFiles,
  VersionGuides,
} from "ariakit/protocol";
import { format } from "oxfmt";
import { splitModel } from "./cli-model-parts.ts";
import { buildModel } from "./cli-model.ts";
import {
  readCode,
  removeClientLine,
  replaceImports,
} from "./cli-version-code.ts";
import {
  getComponentDocs,
  getExampleDocs,
  readPage,
} from "./cli-version-docs.ts";
import {
  assertFileNames,
  examplePreviewConfig,
  getFileId,
  getNextjsExamplesDir,
  inlineOptions,
} from "./cli-version-files.ts";
import { goneNames } from "./cli-version-gone.ts";
import type { GoneEntry } from "./cli-version-gone.ts";
import { readOnlyExamples, serverFileNote } from "./cli-version-notes.ts";
import { getNextjsEntryFile } from "./nextjs.ts";
import { toPosixPath } from "./path.ts";
import { isPlusFile, PLUS_DIR, PLUS_STYLES } from "./plus-folder.ts";
import { discoverPreviews, readPreviewMetadata } from "./preview-discovery.ts";
import type { DiscoveredPreview } from "./preview-discovery.ts";
import { getInlinedCompanionFiles, isInlinedFile } from "./source-inline.ts";
import { collectSource, FORMAT_OPTIONS } from "./source.ts";
import type { CollectedSource, SourceFile } from "./source.ts";

/** The folders with our components, the free ones first. */
const uiDirs = ["packages/ariakit-ui/src", `app/src/${PLUS_DIR}/ui`];

/** The start of the imports of these folders in our repository. */
const uiPaths = ["@ariakit/ui", `#app/${PLUS_DIR}/ui`];

// A person writes these ranges. The ones of the installed packages would refuse
// a new Next.js project.
export const requires: Manifest["requires"] = {
  react: ">=19",
  tailwindcss: ">=4.3.3",
};

// Each project that can use our files has them, so no command installs them.
const projectPackages = new Set(["react", "react-dom", "next", "tailwindcss"]);

/** The folders that the docs name. A project can have others. */
const folders: Folders = {
  examples: "@/components",
  components: "@/components/ui",
  styles: "@/components/ui",
};

export interface Version {
  manifest: Manifest;
  /** The files of the free examples. */
  files: VersionFiles;
  docs: VersionDocs;
  /** The own files of each Plus example. They are nowhere else. */
  plus: Record<Name, VersionFiles>;
  /** They need Ariakit Plus too. */
  guides: VersionGuides;
  /**
   * What the program composes the components from, as JSON. The manifest has
   * the hash of each text.
   */
  models: ModelTexts;
  /** Nobody gets them. */
  whole: WholeFiles;
}

export type ModelTexts = { [Part in keyof ModelHashes]: string };

/**
 * Our files as they are in the repository, each one whole. `cli-version-test`
 * compares the composed files with them.
 */
export interface WholeFiles {
  /** All of them, also the ones that only our own files import. */
  infos: Manifest["files"];
  texts: VersionFiles;
  /** The CSS files, in the order in which they must be imported. */
  styleOrder: FileId[];
}

export interface BuildVersionParams {
  /** The id of the version, such as `2027-01-14`. */
  version: string;
  /** The commit of the checkout. */
  commit: string;
  /** The folder of the checkout. */
  source: string;
  /** Without it, nothing checks for names that are gone. */
  previous?: PreviousManifest;
  gone?: GoneEntry[];
}

/** The part of the last version that a new one needs. */
export const previousManifestSchema = manifestSchema.pick({
  items: true,
  files: true,
  gone: true,
});

export type PreviousManifest = Pick<Manifest, "items" | "files" | "gone">;

interface VersionFile {
  source: string;
  /** The text that the source collector gave. */
  collected: string;
  text: string;
  info: Omit<FileInfo, "license">;
}

/** An example or a component before its files have their names. */
interface Entry {
  name: Name;
  /** The paths of its own files, the entry first. */
  own: [string, ...string[]];
  source: CollectedSource;
}

interface Example extends Entry {
  preview: DiscoveredPreview;
}

interface Component extends Entry {
  title: string;
  description: string;
  /** The sentence of the description that says when to use it. */
  use: string;
}

/** Compares by characters. `localeCompare` depends on the computer. */
function compare(a: string, b: string) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function sortKeys<K extends string, T>(record: Record<K, T>) {
  // The keys of a record are strings for TypeScript.
  const entries = Object.entries(record) as [K, T][];
  entries.sort(([a], [b]) => compare(a, b));
  return Object.fromEntries(entries) as Record<K, T>;
}

function removeTsEnding(path: string) {
  return path.replace(/\.tsx?$/, "");
}

function getPackageName(path: string) {
  return path
    .split("/")
    .slice(0, path.startsWith("@") ? 2 : 1)
    .join("/");
}

/** Whether the file is only for a read-only example. */
function isReadOnly(id: FileId) {
  return Object.keys(readOnlyExamples).some((name) =>
    [`examples/${name}/`, `examples/${name}.`].some((start) =>
      id.startsWith(start),
    ),
  );
}

/** Collects all files of a version and the versions of their packages. */
export class VersionFileSet {
  readonly files = new Map<FileId, VersionFile>();
  readonly packages = new Map<string, string>();
  readonly #source: string;

  constructor(source: string) {
    this.#source = source;
  }

  getId(path: string) {
    return getFileId(this.#source, path);
  }

  #addPackage(name: string, version: string, id: FileId) {
    if (version === "latest") {
      throw new Error(`The package ${name} of ${id} has no version`);
    }
    const range = `^${version}`;
    const previous = this.packages.get(name);
    if (previous && previous !== range) {
      throw new Error(`${name} has two versions: ${previous} and ${range}`);
    }
    this.packages.set(name, range);
  }

  /** Adds the packages of the file, and returns the names for its manifest. */
  #getPackages(id: FileId, file: SourceFile, paths: string[]) {
    const packages = new Set<string>();
    const devPackages = new Set<string>();
    for (const name of paths.map(getPackageName)) {
      if (name.startsWith("node:")) continue;
      if (projectPackages.has(name)) continue;
      const version = file.dependencies?.[name];
      const typesName = `@types/${name.replace(/^@(.+)\//, "$1__")}`;
      const typesVersion = file.devDependencies?.[typesName];
      if (!version && !typesVersion) {
        throw new Error(`The package ${name} of ${id} has no version`);
      }
      if (version) {
        this.#addPackage(name, version, id);
        packages.add(name);
      }
      if (typesVersion) {
        this.#addPackage(typesName, typesVersion, id);
        devPackages.add(typesName);
      }
    }
    return {
      ...(packages.size ? { packages: [...packages].sort(compare) } : {}),
      ...(devPackages.size
        ? { devPackages: [...devPackages].sort(compare) }
        : {}),
    };
  }

  /** Returns the files of the repository that are in one file of a version. */
  #getSources(path: string) {
    if (!isInlinedFile(path)) return [path];
    return [path, ...getInlinedCompanionFiles(path, inlineOptions)];
  }

  async #getFile(
    id: FileId,
    file: SourceFile,
    getTarget: (path: string) => FileId,
  ): Promise<VersionFile> {
    if (id.endsWith(".css")) {
      const text = file.content.replaceAll("\r\n", "\n");
      const info = {
        imports: {},
        ...this.#getPackages(id, file, Object.keys(file.dependencies ?? {})),
        exports: [],
      };
      return { source: file.id, collected: file.content, text, info };
    }
    const imports: Record<string, FileId> = {};
    const placed = replaceImports(id, file.content, (path) => {
      if (!path.startsWith(".")) return path;
      const target = getTarget(path);
      const targetPath = posix.relative(posix.dirname(id), target);
      const text = targetPath.startsWith(".") ? targetPath : `./${targetPath}`;
      imports[text] = target;
      return text;
    });
    const name = basename(id);
    const withoutLine = removeClientLine(name, placed);
    const { code, errors } = await format(name, withoutLine, FORMAT_OPTIONS);
    if (errors[0]) {
      throw new Error(`${file.id} has an error: ${errors[0].message}`);
    }
    const facts = readCode(id, code);
    const paths = facts.imports.map(({ path }) => path);
    // A read-only example can have pages for the server.
    const isClientFile = isReadOnly(id)
      ? withoutLine !== placed
      : id.endsWith(".tsx");
    const isClient = isClientFile || facts.callsHook;
    const info = {
      imports: sortKeys(imports),
      ...(isClient && !id.endsWith(".server.ts")
        ? { client: true as const }
        : {}),
      ...this.#getPackages(
        id,
        file,
        paths.filter((path) => !path.startsWith(".")),
      ),
      exports: facts.exports,
    };
    return { source: file.id, collected: file.content, text: code, info };
  }

  /**
   * Returns the import paths that our files have in most projects, by the ones
   * in our repository.
   */
  getPackagePaths() {
    const paths = new Map<string, string>();
    for (const [id, { source }] of this.files) {
      if (id.startsWith("examples/")) continue;
      const target = placePath({ id, manifest: { items: {} }, folders });
      const i = isPlusFile(source) ? 1 : 0;
      const sourceDir = join(this.#source, uiDirs[i] ?? "");
      for (const file of this.#getSources(source)) {
        const path = removeTsEnding(toPosixPath(relative(sourceDir, file)));
        paths.set(`${uiPaths[i]}/${path}`, removeTsEnding(target));
      }
    }
    return paths;
  }

  /** Returns the files that these files import. */
  getImports(ids: FileId[]) {
    const infos = ids.map((id) => this.files.get(id)?.info);
    return new Set(infos.flatMap((info) => Object.values(info?.imports ?? {})));
  }

  /** Returns the files of an item, from the paths of its own ones. */
  getItemFiles([entry, ...others]: Entry["own"]) {
    // A component and its style recipe are often one file.
    const ids = new Set([entry, ...others].map((path) => this.getId(path)));
    return { entry: this.getId(entry), own: [...ids] } satisfies Partial<Item>;
  }

  /** Adds the files that an item needs. */
  async add({ files }: CollectedSource) {
    for (const [name, file] of Object.entries(files)) {
      const id = this.getId(file.id);
      const previous = this.files.get(id);
      if (previous && previous.source !== file.id) {
        throw new Error(
          `Two files want the name ${id}: ${previous.source} and ${file.id}`,
        );
      }
      // Most files are in many items, and formatting takes time.
      if (previous?.collected === file.content) continue;
      const versionFile = await this.#getFile(id, file, (path) => {
        const target = files[posix.join(posix.dirname(name), path)];
        if (target) return this.getId(target.id);
        throw new Error(`The import ${path} of ${file.id} leads nowhere`);
      });
      if (previous && previous.text !== versionFile.text) {
        throw new Error(`${file.id} has two texts in one version`);
      }
      this.files.set(id, versionFile);
    }
  }
}

function getHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

function getModelTexts(model: Model): ModelTexts {
  const { free, plus } = splitModel(model);
  return {
    // Nobody reads them, and spaces would make them more than twice as large.
    free: JSON.stringify(free),
    ...(plus.units.length && { plus: JSON.stringify(plus) }),
  };
}

function getNextjsEntry(source: string, name: string) {
  const entry = getNextjsEntryFile(join(getNextjsExamplesDir(source), name));
  if (entry) return entry;
  throw new Error(`The example ${name} has no entry file`);
}

async function getExamples(source: string) {
  const previews = await discoverPreviews({
    srcDir: join(source, "app/src"),
    roots: examplePreviewConfig.roots,
  });
  // The site sorts them in the order of the language of the computer.
  previews.sort((a, b) => compare(a.id, b.id));
  const examples: Example[] = [];
  for (const preview of previews) {
    if (!preview.frameworks.includes("react")) continue;
    const name = preview.id;
    // `ui` is the group of the components.
    if (!nameSchema.safeParse(name).success || getGroup(name) === "ui") {
      throw new Error(`${name} is no name for an example`);
    }
    const entry = preview.entryFiles.react ?? getNextjsEntry(source, name);
    const collected = await collectSource({ entry });
    const others = Object.keys(collected.sources).filter((id) => id !== entry);
    examples.push({
      name,
      preview,
      own: [entry, ...others.sort(compare)],
      source: collected,
    });
  }
  return examples;
}

function getComponentStem(file: string) {
  return basename(file, ".ariakit.react.tsx");
}

/** The path of the texts of a component, in the folder with its license. */
function getComponentTextsPath(file: string) {
  const path = getPreviewPath(getComponentStem(file));
  if (!isPlusFile(file)) return path;
  return path.replace("/recipes/", `/${PLUS_DIR}/recipes/`);
}

/**
 * Reads the texts of a component. They are in the folder of the recipe with its
 * name, also when it has no recipe.
 */
async function getComponentTexts(source: string, file: string) {
  const path = getComponentTextsPath(file);
  const metadata = await readPreviewMetadata(join(source, path), path);
  const { title, componentDescription } = metadata ?? {};
  if (title && componentDescription) {
    return { title, description: componentDescription };
  }
  throw new Error(
    `${path} needs a "title" and a "componentDescription" for the component ui/${getComponentStem(file)}`,
  );
}

/** Fails for a text that is in no file of a component, so nobody reads it. */
async function assertComponentTexts(source: string, components: string[]) {
  const paths = components.map(getComponentTextsPath);
  const pattern =
    "app/src/{recipes,plus/recipes,docs/components}/**/preview.json";
  for (const file of fs.globSync(pattern, { cwd: source })) {
    const path = toPosixPath(file);
    if (paths.includes(path)) continue;
    const metadata = await readPreviewMetadata(join(source, path), path);
    if (!metadata?.componentDescription) continue;
    throw new Error(
      `${path} has a "componentDescription", but it is not the file of a component`,
    );
  }
}

async function getComponents(source: string) {
  const files = uiDirs.flatMap((dir) => {
    const cwd = join(source, dir);
    const paths = fs.globSync("components/*.ariakit.react.tsx", { cwd });
    return paths.map((path) => join(cwd, path));
  });
  await assertComponentTexts(source, files);
  const components: Component[] = [];
  const compareStems = (a: string, b: string) =>
    compare(getComponentStem(a), getComponentStem(b));
  for (const entry of files.sort(compareStems)) {
    const stem = getComponentStem(entry);
    const texts = await getComponentTexts(source, entry);
    const styles = join(dirname(entry), "../styles", `${stem}.ts`);
    components.push({
      name: `ui/${stem}`,
      ...texts,
      use: getUse(
        texts.description,
        `componentDescription in ${getComponentTextsPath(entry)}`,
      ),
      own: fs.existsSync(styles) ? [entry, styles] : [entry],
      source: await collectSource({ entry }),
    });
  }
  return components;
}

/** Returns the sentence that says when to use an example or a component. */
function getUse(description: string, place: string) {
  // Not at each dot, because a name such as Next.js has one.
  const sentences = description.split(/(?<=\.)\s+(?=[A-Z$`])/);
  const [use, ...others] = sentences.filter((sentence) =>
    sentence.startsWith("Use it "),
  );
  if (use?.endsWith(".") && !others.length) return use;
  throw new Error(
    `The ${place} needs one sentence that starts with "Use it" and ends with a period`,
  );
}

/** The path of the file with the texts of an example. */
function getPreviewPath(name: Name) {
  const dir = name.startsWith("components/") ? "docs" : "recipes";
  return `app/src/${dir}/${name}/preview.json`;
}

function getGroup(name: Name) {
  return name.split("/")[0] ?? name;
}

/** Returns the name that the first example of a recipe or a page has. */
function getFirstName(name: Name) {
  const parts = name.split("/");
  const count = parts[0] === "components" ? 2 : 1;
  return parts.slice(0, count).join("/");
}

function getExampleUrl(source: string, name: Name) {
  if (name.startsWith("components/")) {
    const [, component = ""] = name.split("/");
    const hasPage = readPage(source, `components/${component}`);
    return hasPage ? `/react/components/${component}/` : undefined;
  }
  const group = getGroup(name);
  return readPage(source, group) ? `/react/recipes/${group}/` : undefined;
}

function getComponentUrl(source: string, name: Name) {
  const stem = name.replace(/^ui\//, "");
  // The page of a component says more about it than the recipe.
  return (
    getExampleUrl(source, `components/${stem}`) ?? getExampleUrl(source, stem)
  );
}

function getGroupTitle(source: string, group: string) {
  if (group === "ui") return "UI components";
  if (group === "components") return "Component pages";
  const page = readPage(source, group);
  if (page) return page.title;
  throw new Error(`The recipe ${group} has no page`);
}

const baseStyles = "app/src/styles/base.css";
const plusStyles = `app/src/${PLUS_STYLES}`;

/** Returns all CSS files in the order in which the site imports them. */
function getStyleOrder(source: string): FileId[] {
  const paths = [baseStyles, plusStyles].map((path) => join(source, path));
  const css = paths
    .filter((path) => fs.existsSync(path))
    .map((path) => fs.readFileSync(path, "utf8"));
  const imports = css
    .join("\n")
    .matchAll(/^@import "(?:@ariakit\/ui|\.)\/styles\/([^"]+)"/gm);
  return Array.from(imports, ([, name]) => `styles/${name}` as const);
}

function replacePackagePaths(
  name: Name,
  text: string,
  paths: Map<string, string>,
) {
  const result = text.replace(
    /(?:@ariakit\/ui|#app\/plus\/ui)\/[\w./-]+/g,
    (path) => paths.get(removeTsEnding(path)) ?? path,
  );
  // The reader has only our files, not the folders of this repository.
  const uiPath = uiPaths.find((path) => result.includes(path));
  if (!uiPath) return result;
  throw new Error(`The docs of ${name} name the private package ${uiPath}`);
}

interface ExportedName {
  file: FileId;
  name: string;
}

/** Only the names of components, because no code imports our other ones. */
function getExportedNames({
  items,
  files,
}: Pick<Manifest, "items" | "files">): ExportedName[] {
  return Object.values(items).flatMap(({ type, own, entry }) =>
    type === "component"
      ? own
          .flatMap((id) => files[id]?.exports ?? [])
          .map((name) => ({ file: entry, name }))
      : [],
  );
}

interface GetGoneParams extends Pick<Manifest, "items" | "files"> {
  version: string;
  previous?: PreviousManifest;
  entries: GoneEntry[];
}

/**
 * Returns the entries for the names that the version does not have. Fails for a
 * name that is gone since the last version and has no entry.
 */
function getGone({
  version,
  items,
  files,
  previous,
  entries,
}: GetGoneParams): GoneNames[] {
  const exported = getExportedNames({ items, files });
  const names = new Set(exported.map(({ name }) => name));
  const getSavedSince = (file: FileId, name: string) =>
    previous?.gone.find(
      (entry) => entry.file === file && entry.names.includes(name),
    )?.since;
  const gone = entries.flatMap(({ file, names: entryNames, hint, since }) => {
    const missing = entryNames.filter((name) => !names.has(name));
    // A name keeps the version that was the first one without it. Another name
    // of the entry can be new.
    const versions = Map.groupBy(
      missing,
      (name) => since ?? getSavedSince(file, name) ?? version,
    );
    return Array.from(versions, ([since, names]): GoneNames => ({
      file,
      names,
      hint,
      since,
    }));
  });
  if (!previous) return gone;
  const hasEntry = ({ file, name }: ExportedName) =>
    gone.some((entry) => entry.file === file && entry.names.includes(name));
  const previousNames = previous.gone.flatMap(({ file, names }) =>
    names.map((name) => ({ file, name })),
  );
  const missing = [...previousNames, ...getExportedNames(previous)].filter(
    (exported) => !names.has(exported.name) && !hasEntry(exported),
  );
  if (!missing.length) return gone;
  const list = missing.map(({ file, name }) => `- ${name} of ${file}`);
  throw new Error(
    `These names are gone. Say in app/src/lib/cli-version-gone.ts what to use in their place:\n${list.join("\n")}`,
  );
}

function assertAliases(items: Manifest["items"]) {
  const names = new Set(Object.keys(items));
  for (const [name, { aliases = [] }] of Object.entries(items)) {
    for (const alias of aliases) {
      if (names.has(alias)) {
        throw new Error(`The alias ${alias} of ${name} is taken`);
      }
      names.add(alias);
    }
  }
}

function assertStyleOrder({ infos: files, styleOrder }: WholeFiles) {
  // The keys of a record are strings for TypeScript.
  const ids = Object.keys(files) as FileId[];
  const styles = ids.filter((id) => id.endsWith(".css"));
  const missing = styles.filter((id) => !styleOrder.includes(id));
  if (missing[0]) {
    const isFree = files[missing[0]]?.license === "MIT";
    throw new Error(
      `${isFree ? baseStyles : plusStyles} does not import ${missing.join(", ")}`,
    );
  }
  const extra = styleOrder.filter((id) => !styles.includes(id));
  if (extra.length) {
    throw new Error(
      `The site imports styles that no item needs: ${extra.join(", ")}`,
    );
  }
}

/** Returns the files whose code a file uses, and not only their types. */
function getUsedFiles({ imports }: FileInfo, id: FileId, texts: VersionFiles) {
  return readCode(id, texts[id] ?? "").imports.flatMap(({ path, isType }) => {
    const target = imports[path];
    return target && !isType ? target : [];
  });
}

/**
 * Marks our files that use a file for the client, such as a style recipe that
 * extends the one of a component. On the server, that code has no values of the
 * component file, so it would throw as soon as something imports it.
 */
function markClientFiles(files: Manifest["files"], texts: VersionFiles) {
  const clientFiles = new Set<FileId>();
  const usedFiles = new Map<FileId, FileId[]>();
  // The keys of a record are strings for TypeScript.
  for (const id of Object.keys(files) as FileId[]) {
    const file = files[id];
    if (!file) continue;
    if (file.client) {
      clientFiles.add(id);
    } else if (!id.startsWith("examples/") && !id.endsWith(".server.ts")) {
      usedFiles.set(id, getUsedFiles(file, id, texts));
    }
  }
  // A set also visits what the loop adds.
  for (const clientFile of clientFiles) {
    for (const [id, used] of usedFiles) {
      const file = files[id];
      if (!file || !used.includes(clientFile)) continue;
      file.client = true;
      clientFiles.add(id);
    }
  }
}

/**
 * Fails when a server file uses a file for the client, also through others. On
 * the server, that file has no values, so the call of a function throws.
 */
function assertServerFiles({ infos: files, texts }: WholeFiles) {
  const ids = Object.keys(files) as FileId[];
  const serverFiles = new Set(ids.filter((id) => id.endsWith(".server.ts")));
  // A set also visits what the loop adds.
  for (const id of serverFiles) {
    const file = files[id];
    if (!file) continue;
    for (const target of getUsedFiles(file, id, texts)) {
      serverFiles.add(target);
      if (!files[target]?.client) continue;
      throw new Error(
        `${id} needs ${target}, which is for the client. Move the code that it needs to another file.`,
      );
    }
  }
}

/** Fails when a program could not write a file into a project. */
function assertPlaces(manifest: Manifest, files: VersionFiles) {
  const items = Object.entries(manifest.items);
  placeFiles({
    manifest,
    files,
    folders: {
      examples: "src/examples",
      components: "src/components",
      styles: "src/styles",
    },
    endings: "remove",
    useClient: true,
    packages: [],
    examples: items.flatMap(([name, { type }]) =>
      type === "example" ? name : [],
    ),
  });
}

/**
 * The most bytes of a guide. An answer of the MCP server has 20,000, also with
 * its other lines, and a guide is always in one answer.
 */
const MAX_GUIDE_BYTES = 16_000;

/** The guides for agents. A checkout without the private folder has none. */
function getGuides(source: string) {
  const dir = join(source, "app/src", PLUS_DIR, "guides");
  const guides: VersionGuides = {};
  for (const file of fs.globSync("*.md", { cwd: dir }).sort(compare)) {
    const topic = basename(file, ".md");
    const text = fs.readFileSync(join(dir, file), "utf8");
    if (!nameSchema.safeParse(topic).success) {
      throw new Error(`The guide ${topic} needs a name such as design`);
    }
    if (Buffer.byteLength(text) > MAX_GUIDE_BYTES) {
      throw new Error(
        `The guide ${topic} has more than ${MAX_GUIDE_BYTES} bytes`,
      );
    }
    guides[topic] = text;
  }
  return guides;
}

/**
 * Turns a checkout of the repository into one version for the CLI: all
 * examples, all components, their packages, and their docs. The same commit
 * always gives the same result.
 */
export async function buildVersion({
  version,
  commit,
  source: sourceDir,
  previous,
  gone = goneNames,
}: BuildVersionParams): Promise<Version> {
  // Imports lead to real paths, and the folder can be behind a link.
  const source = fs.realpathSync(sourceDir);
  const examples = await getExamples(source);
  const components = await getComponents(source);
  const fileSet = new VersionFileSet(source);
  for (const entry of [...examples, ...components]) {
    await fileSet.add(entry.source);
  }

  const items: Manifest["items"] = {};
  const docs: VersionDocs = {};
  const freeFiles = new Set<FileId>();
  for (const { name, own, preview } of examples) {
    const { title, metadata } = preview;
    const { description = "", plus, aliases } = metadata;
    const readOnly = readOnlyExamples[name];
    if (!readOnly && !preview.entryFiles.react) {
      throw new Error(
        `${name} is a folder of Next.js pages. Say in app/src/lib/cli-version-notes.ts why nobody can add it.`,
      );
    }
    const url = getExampleUrl(source, name);
    const item = fileSet.getItemFiles(own);
    const group = getGroup(name);
    const hasNote = item.own.includes(`examples/${name}.server.ts`);
    items[name] = {
      type: "example",
      title,
      group,
      use: getUse(description, `description of the example ${name}`),
      ...(plus ? { plus: true } : {}),
      ...(readOnly ? { readOnly } : {}),
      ...(hasNote && !readOnly ? { note: serverFileNote } : {}),
      ...(aliases?.length ? { aliases } : {}),
      ...(url ? { url } : {}),
      ...item,
    };
    if (!plus) {
      item.own.forEach((id) => freeFiles.add(id));
    }
    const firstName = getFirstName(name);
    const hasFirst = examples.some((example) => example.name === firstName);
    docs[name] = getExampleDocs({
      title,
      description,
      page: readPage(source, name),
      first: hasFirst && name !== firstName ? firstName : undefined,
    });
  }

  for (const { name, own, title, use } of components) {
    const url = getComponentUrl(source, name);
    items[name] = {
      type: "component",
      title,
      group: "ui",
      use,
      ...(isPlusFile(own[0]) ? { plus: true } : {}),
      ...(url ? { url } : {}),
      ...fileSet.getItemFiles(own),
    };
  }
  const componentDocs = getComponentDocs(
    source,
    components.map(({ own, title, description }) => ({
      title,
      description,
      file: own[0],
      examples: examples.flatMap((example) => {
        const item = items[example.name];
        if (!item) return [];
        const entry = fileSet.getId(own[0]);
        if (!fileSet.getImports(item.own).has(entry)) return [];
        return { name: example.name, use: item.use };
      }),
    })),
  );
  for (const [i, { name }] of components.entries()) {
    docs[name] = componentDocs[i] ?? "";
  }
  const packagePaths = fileSet.getPackagePaths();
  for (const [name, text] of Object.entries(docs)) {
    docs[name] = replacePackagePaths(name, text, packagePaths);
  }

  // The keys of a record are strings for TypeScript.
  const ids = [...fileSet.files.keys()].sort(compare);
  assertFileNames(ids);
  const whole: WholeFiles = {
    infos: {},
    texts: {},
    styleOrder: getStyleOrder(source),
  };
  const { infos, texts } = whole;
  for (const id of ids) {
    const file = fileSet.files.get(id);
    if (!file) continue;
    // The folder of a component decides. An own file of a Plus example is free
    // only when a free example has it too.
    const isPlus = id.startsWith("examples/")
      ? !freeFiles.has(id)
      : isPlusFile(file.source);
    infos[id] = { ...file.info, license: isPlus ? "Ariakit Plus" : "MIT" };
    texts[id] = file.text;
  }
  markClientFiles(infos, texts);
  assertStyleOrder(whole);
  assertServerFiles(whole);
  const models = getModelTexts(
    buildModel({
      packageDir: join(source, "app"),
      roots: uiDirs.map((dir, index) => ({
        dir: join(source, dir),
        importPath: uiPaths[index] ?? dir,
        isPlus: index > 0,
      })),
      styleOrder: whole.styleOrder,
      examples: Object.fromEntries(
        examples.map(({ name }) => [
          name,
          pickFiles(texts, items[name]?.own ?? [], () => true),
        ]),
      ),
    }),
  );
  const own = Object.values(items).flatMap((item) => item.own);
  const neededIds = new Set([...own, ...fileSet.getImports(own)]);
  const files = Object.fromEntries(
    Object.entries(infos).filter(([id]) => neededIds.has(id as FileId)),
  );
  const groups = new Set(Object.values(items).map(({ group }) => group));
  const manifest: Manifest = {
    format: 1,
    version,
    commit,
    groups: Object.fromEntries(
      [...groups]
        .sort(compare)
        .map((group) => [group, { title: getGroupTitle(source, group) }]),
    ),
    items: sortKeys(items),
    files,
    models: {
      free: getHash(models.free),
      ...(models.plus && { plus: getHash(models.plus) }),
    },
    packages: sortKeys(Object.fromEntries(fileSet.packages)),
    requires,
    gone: getGone({ version, items, files: infos, previous, entries: gone }),
  };
  manifestSchema.parse(manifest);
  assertAliases(items);
  assertPlaces({ ...manifest, files: infos }, texts);

  const plus: Version["plus"] = {};
  for (const [name, item] of Object.entries(manifest.items)) {
    if (!item.plus || item.type !== "example") continue;
    plus[name] = pickFiles(texts, item.own, (id) => !freeFiles.has(id));
  }
  return {
    manifest,
    files: pickFiles(texts, [...freeFiles].sort(compare), () => true),
    docs: sortKeys(docs),
    plus,
    guides: getGuides(source),
    models,
    whole,
  };
}

function pickFiles(
  files: VersionFiles,
  ids: FileId[],
  filter: (id: FileId) => boolean,
) {
  const result: VersionFiles = {};
  for (const id of ids) {
    const text = files[id];
    if (text == null || !filter(id)) continue;
    result[id] = text;
  }
  return result;
}
