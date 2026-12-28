/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// The rules of each answer are in `ariakit/protocol`.
import type {
  DocsAnswer,
  FileId,
  FilesAnswer,
  GuideAnswer,
  ListAnswer,
  Manifest,
  Name,
  NamesAnswer,
  VersionFiles,
} from "ariakit/protocol";
import { MAX_NAMES } from "ariakit/protocol";
import { CliError } from "./cli-error.ts";
import { getSimilar } from "./cli-names.ts";
import { CLI_PACKAGE, getCliCommand } from "./cli.ts";
import type { VersionStore } from "./versions.ts";
import {
  findManifest,
  readDocs,
  readFiles,
  readGuides,
  readManifest,
  readPlusFiles,
  readVersionList,
} from "./versions.ts";

export interface AnswerParams {
  store: VersionStore;
  search: URLSearchParams;
  /** Asks whether the person has Ariakit Plus. */
  hasPlus: () => Promise<boolean>;
}

interface AskedVersion {
  store: VersionStore;
  version: string;
  latest: string;
  /** All saved versions, from the oldest to the newest. */
  ids: string[];
  manifest: Manifest;
}

function getVersionError(version: string) {
  const message = `The version ${version} does not exist.`;
  return new CliError({ code: "VERSION", message });
}

function getVersionIndex(ids: string[], version: string) {
  const index = ids.indexOf(version);
  if (index < 0) throw getVersionError(version);
  return index;
}

async function getAskedVersion({
  store,
  search,
}: AnswerParams): Promise<AskedVersion> {
  const list = await readVersionList(store);
  if (!list) {
    const message = "There is no version yet.";
    throw new CliError({ code: "VERSION", message });
  }
  const ids = list.versions.map(({ id }) => id);
  const named = search.get("version");
  const version = named || list.latest;
  // After a rollback, the asked version can be newer than the latest one.
  const isNewer = getVersionIndex(ids, version) > ids.indexOf(list.latest);
  // Without a name, a missing manifest is our mistake, and not one of the
  // request.
  const manifest = named
    ? await findManifest(store, version)
    : await readManifest(store, version);
  if (!manifest) throw getVersionError(version);
  return {
    store,
    version,
    latest: isNewer ? version : list.latest,
    ids,
    manifest,
  };
}

function isExample(id: FileId) {
  return id.startsWith("examples/");
}

/** Whether a file that is not under `examples/` needs Ariakit Plus. */
function isPlusPart({ files }: Manifest, id: FileId) {
  return !isExample(id) && files[id]?.license === "Ariakit Plus";
}

/** All files that are not under `examples/`. */
function getComponentFiles({ files }: Manifest) {
  // The keys of a record are strings for TypeScript.
  const ids = Object.keys(files) as FileId[];
  return ids.filter((id) => !isExample(id));
}

/** Returns these entries of a record, which must be there. */
function pick<K extends string, V>(record: Record<K, V>, keys: Iterable<K>) {
  const entries = Array.from(new Set(keys))
    .sort()
    .map((key) => {
      if (!Object.hasOwn(record, key)) throw new Error(`There is no ${key}`);
      return [key, record[key]] as const;
    });
  // `Object.fromEntries` returns the keys as strings.
  return Object.fromEntries(entries) as Record<K, V>;
}

function getItem({ items }: Manifest, name: Name) {
  const item = Object.hasOwn(items, name) && items[name];
  if (!item) throw new Error(`There is no ${name}`);
  return item;
}

/** The name of today for a name or an old name. */
function findName({ items }: Manifest, name: Name) {
  if (Object.hasOwn(items, name)) return name;
  const entries = Object.entries(items);
  return entries.find(([, item]) => item.aliases?.includes(name))?.[0];
}

/**
 * A version after the asked one that has all of these names: the first one,
 * unless files are gone, or a name went away and came back. The asked one
 * misses a name, and the latest one has all of them. A manifest is large, so
 * this halves the versions between them, and does not read each one.
 */
async function getSince(
  { store, version, latest, ids }: AskedVersion,
  names: Name[],
) {
  let since = latest;
  let between = ids.slice(ids.indexOf(version) + 1, ids.indexOf(latest));
  while (between.length) {
    const middle = Math.floor(between.length / 2);
    const id = between[middle];
    if (!id) break;
    const manifest = await findManifest(store, id);
    // A version whose files are gone counts as one without the names, because
    // no project can get it. So the answer always has its files and all names.
    if (manifest && names.every((name) => findName(manifest, name))) {
      since = id;
      between = between.slice(0, middle);
    } else {
      between = between.slice(middle + 1);
    }
  }
  return since;
}

/** Returns the names of today, or throws when the version misses one. */
async function findNames(asked: AskedVersion, names: Name[]) {
  const { store, version, latest, manifest } = asked;
  const missing = names.filter((name) => !findName(manifest, name));
  if (!missing.length) {
    return names.flatMap((name) => findName(manifest, name) ?? []);
  }
  const latestManifest =
    latest === version ? manifest : await readManifest(store, latest);
  const unknown = missing.filter((name) => !findName(latestManifest, name));
  if (unknown.length) {
    throw new CliError({
      code: "NAME",
      message: `Unknown name: ${unknown.join(", ")}`,
      names: unknown,
      similar: getSimilar(Object.keys(manifest.items), unknown),
    });
  }
  throw new CliError({
    code: "NAME",
    message: `Unknown name: ${missing.join(", ")}`,
    names: missing,
    since: await getSince(asked, missing),
  });
}

/** The files that the own files of an item import. */
function getImports(manifest: Manifest, name: Name) {
  return getItem(manifest, name).own.flatMap((id) =>
    Object.values(manifest.files[id]?.imports ?? {}),
  );
}

/** The other `ui/` names with a file that the own files of an item import. */
function getImportedComponents(manifest: Manifest, name: Name) {
  const imports = getImports(manifest, name);
  return Object.entries(manifest.items)
    .filter(([other, { type }]) => type === "component" && other !== name)
    .filter(([, { own }]) => own.some((id) => imports.includes(id)))
    .map(([component]) => component)
    .sort();
}

interface PickManifestParams {
  manifest: Manifest;
  names: Name[];
  /** The files that the answer is about. */
  ids: FileId[];
  gone?: Manifest["gone"];
}

/** The manifest as `FilesAnswer` describes it. */
function pickManifest({ manifest, names, ids, gone = [] }: PickManifestParams) {
  const packages = ids.flatMap((id) => {
    const file = manifest.files[id];
    return [...(file?.packages ?? []), ...(file?.devPackages ?? [])];
  });
  return {
    ...manifest,
    items: pick(manifest.items, names),
    files: pick(manifest.files, [...getComponentFiles(manifest), ...ids]),
    packages: pick(manifest.packages, packages),
    gone,
  };
}

/**
 * Reads the texts of files. `names` are the names whose examples the person can
 * have. Only for them, this reads the files of Plus examples. The caller checks
 * that the person can have the components of `ids`.
 */
async function readTexts(
  { store, version, manifest }: AskedVersion,
  names: Name[],
  ids: FileId[],
) {
  const plusNames = names.filter((name) => {
    const { type, plus } = getItem(manifest, name);
    return plus && type === "example";
  });
  if (ids.some((id) => isPlusPart(manifest, id))) {
    plusNames.push("ui");
  }
  const texts = await Promise.all([
    readFiles(store, version),
    ...plusNames.map((name) => readPlusFiles(store, version, name)),
  ]);
  const all: VersionFiles = Object.assign({}, ...texts);
  return pick(all, ids);
}

export async function getListAnswer(params: AnswerParams): Promise<ListAnswer> {
  const { version, latest, manifest } = await getAskedVersion(params);
  const { groups } = manifest;
  const group = params.search.get("group");
  if (group && !Object.hasOwn(groups, group)) {
    throw new CliError({
      code: "NAME",
      message: `Unknown group: ${group}`,
      names: [group],
      similar: getSimilar(Object.keys(groups), [group]),
    });
  }
  const items = Object.entries(manifest.items)
    .filter(([, item]) => !group || item.group === group)
    .map(([name, { type, title, group: itemGroup, use, plus, readOnly }]) => ({
      name,
      type,
      title,
      group: itemGroup,
      plus,
      readOnly,
      use: group ? use : undefined,
    }));
  return { version, latest, groups, items };
}

export async function getDocsAnswer(params: AnswerParams): Promise<DocsAnswer> {
  const askedName = params.search.get("name");
  if (!askedName) {
    const message = "The name is missing.";
    throw new CliError({ code: "REQUEST", message });
  }
  const asked = await getAskedVersion(params);
  const { store, version, latest, manifest } = asked;
  const [name = askedName] = await findNames(asked, [askedName]);
  const { own, plus } = getItem(manifest, name);
  const canRead = !plus || (await params.hasPlus());
  const [docs, source] = await Promise.all([
    readDocs(store, version),
    canRead ? readTexts(asked, [name], own) : null,
  ]);
  return {
    version,
    latest,
    name,
    docs: docs[name] ?? "",
    source,
    manifest: pickManifest({
      manifest,
      names: [name],
      ids: [...own, ...getImports(manifest, name)],
    }),
    components: getImportedComponents(manifest, name),
  };
}

export async function getGuideAnswer(
  params: AnswerParams,
): Promise<GuideAnswer> {
  const topic = params.search.get("topic");
  if (!topic) {
    const message = "The topic is missing.";
    throw new CliError({ code: "REQUEST", message });
  }
  const { store, version, latest } = await getAskedVersion(params);
  // Each client needs it, and not only the MCP server. Before the guides, so
  // that nothing reads them for another person.
  if (!(await params.hasPlus())) {
    throw new CliError({
      code: "PLUS",
      message: "The guides need Ariakit Plus.",
      url: "/plus",
      command: getCliCommand("list"),
    });
  }
  const guides = await readGuides(store, version);
  const text = Object.hasOwn(guides, topic) ? guides[topic] : undefined;
  if (text == null) {
    throw new CliError({
      code: "NAME",
      message: `Unknown topic: ${topic}`,
      names: [topic],
      similar: Object.keys(guides),
    });
  }
  return { version, latest, topic, text };
}

/** Says how to add everything that is free. */
function getPlusError(manifest: Manifest, names: Name[], hasAll: boolean) {
  const isPlus = (name: Name) => !!getItem(manifest, name).plus;
  const freeNames = names
    .flatMap((name) =>
      isPlus(name) ? getImportedComponents(manifest, name) : name,
    )
    .filter((name) => !isPlus(name));
  const otherNames = freeNames.filter(
    (name) => !hasAll || !name.startsWith("ui/"),
  );
  // Without the quotes, a shell looks for files with such a name.
  const allNames = hasAll ? ['"ui/*"', ...otherNames] : otherNames;
  const args = Array.from(new Set(allNames)).join(" ");
  return new CliError({
    code: "PLUS",
    message: `${names.filter(isPlus).join(", ")} needs Ariakit Plus.`,
    url: "/plus",
    // Without a component in the example, there is nothing to add.
    command: getCliCommand(args ? `add ${args}` : "list"),
  });
}

export async function getFilesAnswer(
  params: AnswerParams,
): Promise<FilesAnswer> {
  const { search } = params;
  const askedNames = (search.get("names") ?? "").split(",").filter(Boolean);
  if (!askedNames.length || askedNames.length > MAX_NAMES) {
    const message = `Ask for 1 to ${MAX_NAMES} names.`;
    throw new CliError({ code: "REQUEST", message });
  }
  const asked = await getAskedVersion(params);
  const { version, latest, ids, manifest } = asked;
  const from = search.get("from");
  if (from && getVersionIndex(ids, from) > ids.indexOf(version)) {
    const message = `The project already has the version ${from}.`;
    throw new CliError({ code: "REQUEST", message });
  }
  const hasAll = askedNames.includes("ui/*");
  const otherNames = askedNames.filter((name) => name !== "ui/*");
  const names = Array.from(new Set(await findNames(asked, otherNames)));
  const items = names.map((name) => getItem(manifest, name));
  const readOnlyName = names.find((name) => getItem(manifest, name).readOnly);
  if (readOnlyName) {
    const { readOnly } = getItem(manifest, readOnlyName);
    // Without the name, a person who asked for several must guess which one.
    const message = `${readOnlyName}: ${readOnly}`;
    throw new CliError({ code: "REQUEST", message });
  }
  const hasExamples = search.get("examples") !== "false";
  const files = items.flatMap((item) => item.files);
  const isPlusId = (id: FileId) => isPlusPart(manifest, id);
  const needsPlus =
    files.some(isPlusId) || (hasExamples && items.some(({ plus }) => plus));
  if (needsPlus && !(await params.hasPlus())) {
    throw getPlusError(manifest, names, hasAll);
  }

  if (hasAll) {
    const allFiles = getComponentFiles(manifest);
    // A project can have a file from the time when it was free. So this is no
    // error, and the program sees in the manifest why the text is missing.
    const canHaveAll = !allFiles.some(isPlusId) || (await params.hasPlus());
    // An old program would take a file without its text for one that is gone,
    // and remove it.
    if (!canHaveAll && search.get("partial") !== "true") {
      throw new CliError({
        code: "UPGRADE",
        message: "This version of ariakit is too old.",
        command: `npx ${CLI_PACKAGE}`,
      });
    }
    files.push(...allFiles.filter((id) => canHaveAll || !isPlusId(id)));
  }
  const styles = files.flatMap((id) => manifest.files[id]?.styles ?? []);
  // Without the examples, their CSS files stay, because the person can use the
  // classes in their own code.
  const answerFiles = [...files, ...styles].filter(
    (id) => hasExamples || !isExample(id),
  );
  const componentNames = hasAll
    ? Object.keys(manifest.items).filter((name) => name.startsWith("ui/"))
    : [];
  return {
    version,
    latest,
    manifest: pickManifest({
      manifest,
      names: [...names, ...componentNames],
      ids: answerFiles,
      gone: hasAll ? manifest.gone : [],
    }),
    files: await readTexts(asked, hasExamples ? names : [], answerFiles),
  };
}

export async function getNamesAnswer(
  store: VersionStore,
): Promise<NamesAnswer> {
  const list = await readVersionList(store);
  if (!list) return { version: null, commit: null, names: {} };
  const { version, commit, items } = await readManifest(store, list.latest);
  const names: NamesAnswer["names"] = {};
  for (const [name, { readOnly }] of Object.entries(items)) {
    names[name] = readOnly ? "read" : "add";
  }
  return { version, commit, names };
}
