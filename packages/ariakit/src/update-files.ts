// Decides what each file of a project becomes in another version of our files.
// It reads the code of the project, and it writes nothing.
import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { diffIndices } from "node-diff3";
import { getSourceFolders, readFolder, readTextFile } from "./files.ts";
import { formatLike } from "./format-files.ts";
import type { Formatter } from "./format.ts";
import { readImportMappings } from "./import-mappings.ts";
import { mergeFile, readText, writeText } from "./merge.ts";
import type { MergeResult, Side, VersionText } from "./merge.ts";
import { findFilesInWay, readOwnFiles } from "./own-files.ts";
import { getIds, placeFiles, placePath, removeEnding } from "./place-files.ts";
import type {
  Client,
  Conflict,
  FileId,
  FilesAnswer,
  Manifest,
  NoteCode,
  Plan,
  ProjectConfig,
  Result,
} from "./protocol.ts";
import type { ImportConfig } from "./source.ts";
import {
  createFindImported,
  getExportedNames,
  getImportedFiles,
  getNamedImports,
  hideImports,
  moveImports,
} from "./update-imports.ts";
import type { FindImported, MovedFile, MovedImport } from "./update-imports.ts";

export type Version = Pick<FilesAnswer, "version" | "manifest" | "files">;

/** One of our files, as the project has it now. */
interface ProjectFile {
  id: FileId;
  path: string;
  text: string;
}

/** Folders with code of the project that `getSourceFolders` leaves out. */
const settingsFolders = [".storybook"];

const codePattern = /\.(?:[cm]?[jt]sx?|astro|css|html|mdx?|svelte|vue)$/;

/** Reads all code of a project, but not the one of its packages. */
function readCode(project: string) {
  const texts = new Map<string, string>();
  const visit = (folder: string) => {
    const path = join(project, folder);
    for (const { name } of readFolder(path)) {
      if (!codePattern.test(name)) continue;
      const file = posix.join(folder, name);
      const text = readTextFile(join(project, file));
      if (text == null) continue;
      texts.set(file, text);
    }
    const settings = settingsFolders.filter((name) =>
      existsSync(join(path, name)),
    );
    for (const name of [...getSourceFolders(path), ...settings]) {
      // Another package of a monorepo is another project.
      if (existsSync(join(path, name, "package.json"))) continue;
      visit(posix.join(folder, name));
    }
  };
  visit("");
  return texts;
}

/** The path of a file that is not under `examples/`. */
export function getPath(
  id: FileId,
  { folders }: Pick<ImportConfig, "folders">,
) {
  return placePath({ id, folders, manifest: { items: {} } });
}

interface PlaceVersionParams {
  version: Version;
  settings: ImportConfig;
  packages: string[];
  existing: Record<FileId, string>;
}

/** Our texts of one version, as they are in the project without an edit. */
function placeVersion({
  version: { manifest, files },
  settings,
  packages,
  existing,
}: PlaceVersionParams) {
  const texts = placeFiles({
    ...settings,
    manifest,
    files,
    packages,
    existing,
  });
  return (id: FileId) =>
    Object.hasOwn(files, id) ? texts[getPath(id, settings)] : undefined;
}

/**
 * The files of the new version whose text this person does not get, because
 * they need Ariakit Plus. The project can have them from before that.
 */
function getPlusOnlyIds({ manifest, files }: Version) {
  const ids = getIds(manifest.files).filter(
    (id) =>
      manifest.files[id]?.license === "Ariakit Plus" &&
      !Object.hasOwn(files, id),
  );
  return new Set(ids);
}

/** The files that a file needs, without the ones that these need. */
function getNeededFiles(id: FileId, manifest: Manifest) {
  const info = manifest.files[id];
  return [...Object.values(info?.imports ?? {}), ...(info?.styles ?? [])];
}

/** Where the names are that a file had in an earlier version. */
interface NameMoves {
  moved: Map<string, FileId>;
  gone: Set<string>;
}

/** Compares the names of our files in the earlier versions with the new one. */
function findNameMoves(versions: Version[], next: Manifest) {
  const homes = new Map<string, FileId>();
  for (const id of getIds(next.files)) {
    for (const name of next.files[id]?.exports ?? []) {
      homes.set(name, id);
    }
  }
  const moves = new Map<FileId, NameMoves>();
  for (const { manifest } of versions) {
    for (const id of getIds(manifest.files)) {
      for (const name of manifest.files[id]?.exports ?? []) {
        const home = homes.get(name);
        if (home === id) continue;
        const file = moves.get(id) ?? { moved: new Map(), gone: new Set() };
        moves.set(id, file);
        if (home) {
          file.moved.set(name, home);
        } else {
          file.gone.add(name);
        }
      }
    }
  }
  return moves;
}

/** The files that have our names of a file of the project now. */
function findHomes(text: string, moves?: NameMoves) {
  // An earlier update already did this for the other names of earlier versions.
  const names = [...getExportedNames(text)];
  const homes = names.flatMap((name) => moves?.moved.get(name) ?? []);
  const hasGone = names.some((name) => moves?.gone.has(name));
  return { homes: [...new Set(homes)], hasGone };
}

/** Finds all lines that differ, with the lines of both texts. */
function findChanges(mine: string, next: string): Conflict["parts"] {
  const changes = diffIndices(mine.split("\n"), next.split("\n"));
  return changes.map(({ buffer1, buffer1Content, buffer2Content }) => ({
    line: buffer1[0] + 1,
    mine: buffer1Content.join("\n"),
    new: buffer2Content.join("\n"),
  }));
}

/** The lines that the person changed in a file of ours. */
function findEdits(text: string, ourTexts: string[]): Conflict["parts"] {
  const lines = text.split("\n");
  const edits = ourTexts.map((ourText) =>
    diffIndices(ourText.split("\n"), lines).map(({ buffer1, buffer2 }) => ({
      start: buffer2[0],
      end: buffer2[0] + buffer2[1],
      count: buffer1[1] + buffer2[1],
    })),
  );
  const count = (parts: { count: number }[]) =>
    parts.reduce((sum, part) => sum + part.count, 0);
  const [closest = []] = edits.sort((a, b) => count(a) - count(b));
  return closest.map(({ start, end }) => ({
    line: start + 1,
    mine: lines.slice(start, end).join("\n"),
    new: "",
  }));
}

interface FindLineParams {
  line: number;
  before: string;
  after: string;
  /** Whether new lines directly before this one belong to its conflict. */
  hasNewLines: boolean;
}

/** Finds where a line of a text is after a change of the text. */
function findLine({ line, before, after, hasNewLines }: FindLineParams) {
  const index = line - 1;
  let offset = 0;
  for (const { buffer1, buffer2 } of diffIndices(
    before.split("\n"),
    after.split("\n"),
  )) {
    const [start, count] = buffer1;
    if (index < start) break;
    if (hasNewLines && index === start) return buffer2[0] + 1;
    // The line itself is different now, so this is where its new text starts.
    if (index < start + count) return buffer2[0] + 1;
    offset = buffer2[0] + buffer2[1] - (start + count);
  }
  return line + offset;
}

function hasCrlf(text: string) {
  return text.includes("\r\n");
}

/** For a text without the line breaks and the mark of its file. */
function getText(raw: string) {
  return readText(raw).text;
}

/** The sides of the person, as in `UpdateOptions`. */
export interface SideOptions extends Record<Side, string[]> {
  isRetry?: boolean;
  rest?: Side;
}

/** Finds the side that the person chose for each conflict. */
function chooseSides(
  paths: string[],
  options: SideOptions,
): Result<Map<string, Side>> {
  const sides = new Map<string, Side>();
  for (const side of ["mine", "new"] as const) {
    for (const name of options[side]) {
      const path = posix.normalize(name);
      const found = paths.includes(path)
        ? [path]
        : paths.filter((other) => posix.basename(other) === path);
      const [first, second] = found;
      if (!first) {
        if (options.isRetry) continue;
        const message = `There is no conflict in ${name}.`;
        return { ok: false, code: "REQUEST", message };
      }
      if (second) {
        const message = `More than one conflict is in a file with the name ${name}: ${found.join(", ")}.`;
        return { ok: false, code: "REQUEST", message };
      }
      if ((sides.get(first) ?? side) !== side) {
        const message = `Both sides were chosen for ${name}.`;
        return { ok: false, code: "REQUEST", message };
      }
      sides.set(first, side);
    }
  }
  if (options.rest) {
    for (const path of paths) {
      if (sides.has(path)) continue;
      sides.set(path, options.rest);
    }
  }
  return { ok: true, value: sides };
}

export interface UpdateFilesParams {
  /**
   * For `mcp`, only our files change. The notes say where each name is now, and
   * the agent changes the other code. Each conflict gets the lines of the
   * person, and the agent brings in the new ones.
   */
  client: Client;
  /** The absolute path of the project. */
  project: string;
  config: ProjectConfig;
  /** How our files are written after the update. */
  settings: ImportConfig;
  /** The names of all dependencies of the project. */
  packages: string[];
  /** The version of `config`. */
  current: Version;
  next: Version;
  /** Returns the versions before `current`, from the oldest to the newest. */
  getEarlier: () => Promise<Version[]>;
  /** Returns undefined for a version that the server has no more. */
  getVersion: (version: string) => Promise<Version | undefined>;
  formatters: Formatter[];
  /** The files whose conflicts get one side, as in `UpdateOptions`. */
  sides: SideOptions;
  /** As in `UpdateOptions`. */
  getSide?: (conflict: Conflict) => Side | undefined;
}

export interface UpdatedFiles extends Pick<
  Plan,
  "write" | "remove" | "kept" | "conflicts" | "notes"
> {
  /** As in `ProjectConfig`, after the update. */
  files: FileId[];
  mine: FileId[];
  pinned: Record<FileId, string>;
  /** Without the files that the person deleted, which `files` still has. */
  presentFiles: FileId[];
  /** The CSS files that `index.css` must import, and the ones that go away. */
  addedStyles: FileId[];
  removedStyles: FileId[];
  /** The files of somebody else that are in the way of a new file. */
  inWay: string[];
}

/** A file of ours that the new version has, maybe in another place. */
interface FileUpdate {
  file: ProjectFile;
  /** The id and the path after the update. */
  id: FileId;
  path: string;
  result: MergeResult;
}

/** A file of ours that the new version does not have. */
interface GoneFile {
  file: ProjectFile;
  edits: Conflict["parts"];
  isEdited: boolean;
  /** As in `ConflictingMerge`. */
  onlyFormat: boolean;
  earlier?: string;
}

export async function updateFiles({
  client,
  project,
  config,
  settings,
  packages,
  current,
  next,
  getEarlier,
  getVersion,
  formatters,
  sides: sideOptions,
  getSide,
}: UpdateFilesParams): Promise<Result<UpdatedFiles>> {
  // For this person, a file without its text is not in the new version.
  const plusOnlyIds = getPlusOnlyIds(next);
  const manifest: Manifest = {
    ...next.manifest,
    files: Object.fromEntries(
      Object.entries(next.manifest.files).filter(
        // The keys of a record are strings for TypeScript.
        ([id]) => !plusOnlyIds.has(id as FileId),
      ),
    ),
  };
  const notes: Plan["notes"] = [];
  const addNote = (code: NoteCode, path: string, message: string) => {
    if (notes.some((note) => note.message === message)) return;
    notes.push({ code, path, message });
  };

  // ---------------------------------------------------------------------------
  // What the project has, and our texts of each version
  // ---------------------------------------------------------------------------

  const code = readCode(project);
  const ourFiles: ProjectFile[] = [];
  const existing = readOwnFiles(project, config, { items: {} });
  const missing = new Set<FileId>();
  const configIds = new Set(config.files);
  const ourPaths = new Set<string>();
  for (const id of configIds) {
    const path = getPath(id, settings);
    const text = existing[id];
    ourPaths.add(path);
    if (text == null) {
      missing.add(id);
      continue;
    }
    ourFiles.push({ id, path, text });
    // The folder can be one that `readCode` leaves out.
    code.set(path, text);
  }
  const oldPaths = [...code.keys()];
  // The code of the person means the files from before the update.
  const mappings = readImportMappings(project);
  const findOldImported = createFindImported({
    ...settings,
    mappings,
    paths: oldPaths,
    packages,
  });

  // The person can use their own file or a package in place of our file, also
  // one with the same name. This is an edit, and no way to import our file. So
  // an import that can mean something else counts as an edit too.
  for (const { id, path, text } of ourFiles) {
    existing[id] = hideImports(text, (importText) => {
      const { paths } = findOldImported(path, importText);
      return !paths.length || paths.some((path) => !ourPaths.has(path));
    });
  }

  const place = (version: Version, settings: ImportConfig) =>
    placeVersion({ version, settings, packages, existing });
  const getNextText = place(next, settings);

  // A file that can go on now still has the text of the version where it
  // stayed.
  const pinned = new Map(
    getIds(config.pinned ?? {})
      .filter((id) => existing[id] != null && !plusOnlyIds.has(id))
      .map((id) => [id, config.pinned?.[id] ?? ""]),
  );
  const pinnedVersions = await Promise.all(
    Array.from(new Set(pinned.values()), getVersion),
  );
  const pinnedByName = new Map(
    pinnedVersions
      .flatMap((version) => version ?? [])
      .map((version) => [
        version.version,
        { ...version, getText: place(version, config) },
      ]),
  );
  const getPinned = (id: FileId) => pinnedByName.get(pinned.get(id) ?? "");
  const getCurrentText = place(current, config);
  const chosenIds = new Set(config.mine);

  const loadEarlier = async () => {
    const versions = await getEarlier();
    return versions.map((version) => ({
      ...version,
      getText: place(version, config),
    }));
  };
  let earlierVersions: ReturnType<typeof loadEarlier> | undefined;
  const getEarlierVersions = () => {
    earlierVersions ??= loadEarlier();
    return earlierVersions;
  };
  const getEarlierTexts = async (id: FileId, isChosen = false) => {
    // The person chose their own lines in such a file, so its text does not
    // show its version. Then only the one of its entry can be an earlier one.
    const versions = isChosen ? [] : await getEarlierVersions();
    // The last one counts when two are equally close, so the entry comes first.
    // When it is in `versions` too, its place there counts.
    const own = getPinned(id);
    return [...(own ? [own] : []), ...versions].flatMap(
      ({ version, getText }) => {
        const text = getText(id);
        return text == null ? [] : [{ version, text } satisfies VersionText];
      },
    );
  };

  /** Our text that a file is from, with the version that its merge found. */
  const getOriginText = async (id: FileId, earlier: string | undefined) => {
    if (!earlier) return getCurrentText(id);
    const texts = await getEarlierTexts(id);
    return texts.find(({ version }) => version === earlier)?.text;
  };

  // ---------------------------------------------------------------------------
  // The merge of each file
  // ---------------------------------------------------------------------------

  const merge = (file: ProjectFile, nextText: string, path = file.path) => {
    const text = getCurrentText(file.id);
    const isChosen = chosenIds.has(file.id);
    return mergeFile({
      path,
      mine: file.text,
      base: text == null ? undefined : { version: current.version, text },
      getEarlier: () => getEarlierTexts(file.id, isChosen),
      next: nextText,
      formatters,
    });
  };

  const getFormats = async (path: string, text: string) => {
    const formats = formatters.map(({ format }) => format(path, text));
    const texts = await Promise.all(formats);
    return texts.flatMap((text) => (text == null ? [] : [getText(text)]));
  };

  const readGoneFile = async (file: ProjectFile): Promise<GoneFile> => {
    // Each edit is a conflict with an empty new version.
    const result = await merge(file, "");
    const { earlier } = result;
    if (result.ok && !result.edited) {
      return { file, edits: [], isEdited: false, onlyFormat: false, earlier };
    }
    // The merge can also be fine with an edit, such as one that only removes
    // lines. The file goes away all the same, so the person must see the edit.
    const onlyFormat = !result.ok && result.onlyFormat;
    const ourText =
      (await getOriginText(file.id, earlier)) ??
      (await getEarlierTexts(file.id)).at(-1)?.text;
    // Without any text of ours, each line can be an edit.
    const texts = [ourText ?? ""];
    const formats = await Promise.all(
      texts.map((text) => getFormats(file.path, text)),
    );
    const edits = findEdits(getText(file.text), [...texts, ...formats.flat()]);
    return { file, edits, isEdited: true, onlyFormat, earlier };
  };

  // They stay as they are, also in `ariakit.json`. So an update brings the new
  // ones when the person has Ariakit Plus one day.
  const plusOnlyFiles = ourFiles.filter(({ id }) => plusOnlyIds.has(id));

  const updates: FileUpdate[] = [];
  const goneFiles: GoneFile[] = [];
  const updatable = ourFiles.filter((file) => !plusOnlyFiles.includes(file));
  const results = updatable.map(async (file) => {
    const nextText = getNextText(file.id);
    if (nextText == null) return readGoneFile(file);
    const { id, path } = file;
    return { file, id, path, result: await merge(file, nextText) };
  });
  for (const result of await Promise.all(results)) {
    if ("result" in result) {
      updates.push(result);
    } else {
      goneFiles.push(result);
    }
  }

  // After a Git merge, new code of the person can import a name from the file
  // that had it in an earlier version.
  const hasUnknownImport = () => {
    const exported = new Map<string, Set<string>>();
    const isUnknown = (path: string, name: string) => {
      const names =
        exported.get(path) ?? getExportedNames(code.get(path) ?? "");
      exported.set(path, names);
      return !names.has(name);
    };
    return [...code].some(([path, text]) =>
      getNamedImports(text).some(({ name, importText }) => {
        const [from, other] = findOldImported(path, importText).paths;
        if (!from || other) return false;
        return ourPaths.has(from) && isUnknown(from, name);
      }),
    );
  };
  // A file with the lines of the person can still have a name that moved in an
  // earlier version.
  const hasOldNames = chosenIds.size > 0;
  if (!earlierVersions && (hasOldNames || hasUnknownImport())) {
    await getEarlierVersions();
  }

  // A file that stayed has the names of its version, which can move later.
  const versions = [
    ...pinnedVersions.flatMap((version) => version ?? []),
    ...((await earlierVersions) ?? []),
    current,
  ];
  const nameMoves = findNameMoves(versions, manifest);

  // An edited file that only has another name now. The edits go there.
  const removedFiles: GoneFile[] = [];
  for (const goneFile of goneFiles) {
    const { file, isEdited } = goneFile;
    const { homes, hasGone } = findHomes(file.text, nameMoves.get(file.id));
    const [id, other] = homes;
    const text = id && getNextText(id);
    const isTaken =
      id && (missing.has(id) || updates.some((update) => update.id === id));
    const canMove = isEdited && !hasGone && !other && !isTaken;
    if (!canMove || !id || text == null) {
      removedFiles.push(goneFile);
      continue;
    }
    const path = getPath(id, settings);
    const result = await merge(file, text, path);
    updates.push({ file, id, path, result });
  }

  // ---------------------------------------------------------------------------
  // The sides of the person
  // ---------------------------------------------------------------------------

  const conflicts: Conflict[] = [];
  for (const { file, id, result } of updates) {
    if (result.ok) continue;
    let { parts } = result;
    if (result.onlyFormat && !formatters.length && client === "cli") {
      // The new side is our whole text then, so the person must see all lines
      // that differ. An edit can also look like a format, such as parentheses.
      parts = findChanges(getText(file.text), getNextText(id) ?? "");
    }
    conflicts.push({ path: file.path, kind: "lines", parts });
  }
  for (const { file, edits, isEdited } of removedFiles) {
    if (!isEdited) continue;
    const { homes } = findHomes(file.text, nameMoves.get(file.id));
    conflicts.push({
      path: file.path,
      kind: "removed",
      ...(homes.length ? { to: homes } : {}),
      parts: edits,
    });
  }
  const chosen = chooseSides(
    conflicts.map(({ path }) => path),
    client === "mcp" ? { mine: [], new: [], rest: "mine" } : sideOptions,
  );
  if (!chosen.ok) return chosen;
  const sides = chosen.value;
  for (const conflict of conflicts) {
    if (sides.has(conflict.path)) continue;
    const side = getSide?.(conflict);
    if (side) {
      sides.set(conflict.path, side);
    }
  }

  /**
   * Finds the formatter that ran on our files, from the ones without edits. It
   * is the one that explains the most of them, because some can still have our
   * own format, or one from a day with other options.
   */
  const findProjectFormatter = async () => {
    const uneditedFiles = updates.map(async ({ file, result }) => {
      if (!result.ok || result.edited) return [];
      const text = await getOriginText(file.id, result.earlier);
      if (text == null) return [];
      return [{ path: file.path, text, mine: getText(file.text) }];
    });
    const files = (await Promise.all(uneditedFiles)).flat();
    let most = files.filter(({ text, mine }) => text === mine).length;
    let found: Formatter | undefined;
    // The rules that need types take long, and a new file never has their
    // fixes, because its types are not there yet. So a file without such a fix
    // before the update may need one after it.
    for (const formatter of formatters.filter(({ isSlow }) => !isSlow)) {
      const formats = await Promise.all(
        files.map(({ path, text }) => formatter.format(path, text)),
      );
      const { length } = files.filter(({ text, mine }, index) => {
        // A file that the formatter cannot read has our own format.
        return getText(formats[index] ?? text) === mine;
      });
      // Both ways of Biome give the same text for most files, and then the
      // first one counts.
      if (length < most) continue;
      if (length === most && found) continue;
      most = length;
      found = formatter;
      if (length === files.length) break;
    }
    return found;
  };

  // The text of each file after the update. Without a side, a conflict has our
  // text here, but then nobody writes the plan.
  const texts = new Map(code);
  const kept: string[] = [];
  const addEarlierNote = async (
    { id, path }: ProjectFile,
    version: string | undefined,
    isEdited: boolean,
  ) => {
    const own = getPinned(id);
    // The update starts with the text that stayed, as everybody expects. Later
    // versions can have the same one.
    if (own && (await getOriginText(id, version)) === own.getText(id)) return;
    if (own && isEdited) {
      const start = version ?? current.version;
      // The text does not show if our old lines are an edit of the person, so
      // they stay.
      const message = `${path} stayed in the version ${own.version}, but it also looks like our file of the version ${start}, so the update starts there. It can keep old lines of ours, or lose an edit of yours, so compare its result with your text in Git.`;
      addNote("EARLIER", path, message);
      return;
    }
    if (!version) return;
    // The text alone does not show which of the two reasons it is.
    const message = `${path} looks like our file of the version ${version}, so the update starts there. If you took out our later changes by hand, this edit is lost, but Git has your text.`;
    addNote("EARLIER", path, message);
  };
  const addFormatNote = (path: string) => {
    // An agent chose nothing, so it must know why there are so many lines.
    if (client === "cli" && sides.has(path)) return;
    if (formatters.length) return;
    const message = `Only the format of ${path} seems to differ from our text, and this project has no formatter that we know.`;
    addNote("FORMAT", path, message);
  };
  const getConflictText = ({ file, id, result }: FileUpdate, side: Side) => {
    if (result.ok) return result.text;
    if (side === "mine") return result.texts.mine;
    if (!result.onlyFormat) return result.texts.new;
    if (formatters.length) return result.texts.new;
    // Only our whole text has one format again.
    return writeText(getNextText(id) ?? "", readText(file.text));
  };
  // A file can have the same text with and without the formatter. The other
  // files then show if the formatter also ran on this one.
  const formatter = await findProjectFormatter();
  const getUneditedText = async ({ file, id, path, result }: FileUpdate) => {
    const nextText = getNextText(id);
    const oldText = await getOriginText(file.id, result.earlier);
    if (!formatter || nextText == null || oldText == null) return;
    // Another program ran on this one, such as a linter with the types.
    const oldFormat = await formatter.format(file.path, oldText);
    if (getText(oldFormat ?? oldText) !== getText(file.text)) return;
    const text = await formatter.format(path, nextText);
    if (text == null) return;
    return writeText(getText(text), readText(file.text));
  };
  for (const update of updates) {
    const { file, id, path, result } = update;
    const side = sides.get(file.path);
    const isEdited = !result.ok || result.edited;
    const uneditedText = isEdited ? undefined : await getUneditedText(update);
    const newText = uneditedText ?? getConflictText(update, side ?? "new");
    texts.delete(file.path);
    texts.set(path, newText);
    await addEarlierNote(file, result.earlier, isEdited);
    if (result.ok) {
      if (!result.edited) continue;
      kept.push(path);
      continue;
    }
    if (result.onlyFormat) {
      addFormatNote(file.path);
    }
    if (!side) continue;
    const nextText = getNextText(id) ?? "";
    const ourTexts = [nextText, ...(await getFormats(path, nextText))];
    // The file can have more edits than the one in the conflict.
    if (ourTexts.includes(getText(newText))) continue;
    kept.push(path);
    if (path === file.path) continue;
    const message = `${file.path} is ${path} now. Imports can be missing or double in it.`;
    addNote("MOVED", file.path, message);
  }

  // ---------------------------------------------------------------------------
  // The imports in all code of the project
  // ---------------------------------------------------------------------------

  // The files that go away when nothing imports them.
  const unused = new Set<string>();
  const ownedPaths = new Set(plusOnlyFiles.map(({ path }) => path));
  // The file that an import without its ending means in the new version.
  const nextImports = new Map(
    getIds(manifest.files).map((id) => [
      removeEnding(getPath(id, settings)),
      id,
    ]),
  );
  for (const { file, isEdited, onlyFormat, earlier } of removedFiles) {
    await addEarlierNote(file, earlier, isEdited);
    if (onlyFormat) {
      addFormatNote(file.path);
    }
    if (!isEdited && nextImports.has(removeEnding(file.path))) {
      // The same import now means a new file, such as for `.ts` and `.tsx`.
      texts.delete(file.path);
    } else if (!isEdited) {
      unused.add(file.path);
    } else if (sides.get(file.path) === "mine") {
      ownedPaths.add(file.path);
      kept.push(file.path);
    } else {
      texts.delete(file.path);
    }
  }

  const deletedPaths = ourFiles
    .map(({ path }) => path)
    .filter((path) => !texts.has(path));

  const updatedPaths = new Set(updates.map(({ path }) => path));
  const ids = new Map<string, FileId>();
  const movedFiles = new Map<string, MovedFile>();
  for (const [id, moves] of nameMoves) {
    const path = getPath(id, settings);
    // The person chose to keep this file with all of its names, now or before.
    if (ownedPaths.has(path)) continue;
    if (code.has(path) && !configIds.has(id)) continue;
    ids.set(path, id);
    const isGone = !Object.hasOwn(manifest.files, id);
    // It stays when something still needs it.
    const canStay = isGone && texts.has(path);
    // The person can keep a name in the old file too.
    const exported = getExportedNames(isGone ? "" : (texts.get(path) ?? ""));
    const names = new Map<string, string>();
    // The person can have kept their own lines in the new file, without this
    // name. The imports then still need the old file.
    const isLeft = (name: string, homePath: string) => {
      // An agent gets a note that the name is gone, so no import changes.
      if (!canStay && client === "cli") return false;
      if (!updatedPaths.has(homePath)) return false;
      return !getExportedNames(texts.get(homePath) ?? "").has(name);
    };
    for (const [name, home] of moves.moved) {
      const homePath = getPath(home, settings);
      ids.set(homePath, home);
      if (exported.has(name)) continue;
      if (isLeft(name, homePath)) continue;
      names.set(name, homePath);
    }
    // An earlier update already did this for the other names of earlier
    // versions.
    const oldNames = getExportedNames(code.get(path) ?? "");
    const homePaths = [...oldNames].flatMap((name) => names.get(name) ?? []);
    const paths = [...new Set(homePaths)];
    if (!isGone) {
      movedFiles.set(path, { names, oldNames, exportAll: [path, ...paths] });
      continue;
    }
    // Something may still need a name that is in no other file.
    const isReplaced = [...oldNames].every((name) => names.has(name));
    movedFiles.set(path, {
      names,
      oldNames,
      to: isReplaced && paths.length === 1 ? paths[0] : undefined,
      exportAll: paths.length && (isReplaced || !canStay) ? paths : [path],
    });
  }

  // An updated file can also import our new files.
  const nextPaths = getIds(manifest.files).map((id) => getPath(id, settings));
  const findNewImported = createFindImported({
    ...settings,
    mappings,
    paths: [...new Set([...oldPaths, ...nextPaths])],
    packages,
  });
  const findImported: FindImported = (path, importText) => {
    const find = updatedPaths.has(path) ? findNewImported : findOldImported;
    return find(path, importText);
  };

  const neededIds = new Set<FileId>();
  // The files that stay because something imports them.
  const stayingPaths = new Set<string>();
  const importedPaths = new Set<string>();
  const addMovedNote = (
    path: string,
    { from, to, names }: MovedImport,
    /** The import that the person must check. */
    importText?: string,
  ) => {
    const what = names.length ? `${names.join(", ")} from` : "All of";
    const verb = names.length > 1 ? "are" : "is";
    const place = `${what} ${from} ${verb} in ${to} now.`;
    const message = importText
      ? `${place} Check "${importText}" in ${path} by hand.`
      : `${place} The import in ${path} is different.`;
    addNote("MOVED", path, message);
  };

  /** Returns the files that have a note now. */
  const addGoneNotes = (path: string, text: string) => {
    const files = new Set<string>();
    for (const { name, importText } of getNamedImports(text)) {
      const [from, other] = findImported(path, importText).paths;
      if (!from || other) continue;
      const id = ids.get(from);
      if (!id || !nameMoves.get(id)?.gone.has(name)) continue;
      // The person can have the name in our file.
      const isGone = !Object.hasOwn(manifest.files, id);
      const names = getExportedNames(texts.get(from) ?? "");
      // Two files that stay still work together.
      const isThere = !isGone || stayingPaths.has(path);
      if (isThere && names.has(name)) continue;
      const hint = manifest.gone.findLast(
        (gone) => gone.file === id && gone.names.includes(name),
      )?.hint;
      const message = `${path} imports ${name}, which the new version does not have.`;
      addNote("GONE", path, hint ? `${message} ${hint}` : message);
      files.add(from);
    }
    return files;
  };

  const codeFormats = formatters.map(
    ({ format, formatOnly = format }) => formatOnly,
  );
  const indexCss = posix.join(settings.folders.styles, "index.css");
  const indexText = texts.get(indexCss) ?? "";
  const indexImports = getImportedFiles(indexCss, indexText, findImported);
  for (const path of indexImports.keys()) {
    importedPaths.add(path);
  }
  // A file that stays can import another one, so the list can grow.
  const importers = [...texts.keys()].filter((path) => {
    if (unused.has(path)) return false;
    if (path === indexCss) return false;
    if (client === "cli") return true;
    return updatedPaths.has(path) || ownedPaths.has(path);
  });
  for (const path of importers) {
    const before = texts.get(path) ?? "";
    const result = moveImports({
      ...settings,
      mappings,
      path,
      text: before,
      findImported,
      movedFiles,
    });
    if (result.text !== before) {
      const { text } = result;
      const newText = await formatLike({
        path,
        text,
        before,
        formats: codeFormats,
      });
      texts.set(path, newText ?? text);
    }
    for (const { to } of [...result.moved, ...result.unsafe]) {
      const id = ids.get(to);
      if (!id) continue;
      neededIds.add(id);
    }
    for (const moved of result.moved) {
      addMovedNote(path, moved);
    }
    for (const moved of result.unsafe) {
      addMovedNote(path, moved, moved.importText);
    }
    const explained = addGoneNotes(path, before);
    const imported = getImportedFiles(path, result.text, findImported);
    for (const [file, importText] of imported) {
      if (file !== path) {
        importedPaths.add(file);
      }
      if (unused.delete(file)) {
        importers.push(file);
        stayingPaths.add(file);
        const message = `The new version does not have ${file}. It stays, because ${path} seems to import it.`;
        addNote("GONE", file, message);
      }
      if (!deletedPaths.includes(file)) continue;
      const id = nextImports.get(removeEnding(file));
      if (id && !importText.endsWith(posix.extname(file))) {
        neededIds.add(id);
      } else if (!explained.has(file)) {
        const message = `${path} seems to import ${file}, which the new version does not have.`;
        addNote("GONE", path, message);
      }
    }
  }
  // The other code of the project stays as it is for an agent. It still says
  // which of the kept files something uses.
  if (client === "mcp" && ownedPaths.size) {
    const read = new Set([...importers, ...unused, indexCss]);
    for (const [path, text] of texts) {
      if (read.has(path)) continue;
      for (const file of getImportedFiles(path, text, findImported).keys()) {
        importedPaths.add(file);
      }
    }
  }
  for (const path of unused) {
    texts.delete(path);
  }

  // ---------------------------------------------------------------------------
  // The new files
  // ---------------------------------------------------------------------------

  const crlfCount = ourFiles.filter(({ text }) => hasCrlf(text)).length;
  const isCrlf = crlfCount > ourFiles.length / 2;
  const updatedIds = new Set(updates.map(({ id }) => id));
  const allIds = new Set(updatedIds);
  /** Returns the files of somebody else that are in the way of a new file. */
  const findInWay = (path: string, text: string) => {
    const paths = findFilesInWay(project, [{ path, text }]);
    // A file of ours that goes away is not in the way.
    return paths.filter((path) => texts.has(path) || !code.has(path));
  };
  /** Returns true when the project has our new text there already. */
  const hasNewText = async (path: string, ourText: string) => {
    const other = readTextFile(join(project, path));
    if (other == null) return false;
    const ourTexts = [ourText, ...(await getFormats(path, ourText))];
    return ourTexts.includes(getText(other));
  };
  // The person can have moved the file, such as to a folder with its name.
  const isLeftOut = (id: FileId) =>
    missing.has(id) && findInWay(getPath(id, settings), "").length > 0;
  /**
   * Returns the files of somebody else that are in the way of a new file, or of
   * one that it needs.
   */
  const findObstacles = async (id: FileId, visited = new Set(updatedIds)) => {
    if (visited.has(id)) return [];
    visited.add(id);
    const path = getPath(id, settings);
    const ourText = getNextText(id) ?? "";
    const obstacles = (await hasNewText(path, ourText))
      ? []
      : findInWay(path, ourText);
    for (const other of getNeededFiles(id, manifest)) {
      if (isLeftOut(other)) continue;
      obstacles.push(...(await findObstacles(other, visited)));
    }
    return obstacles;
  };
  const getGoneHint = (id: FileId, name: string) =>
    manifest.gone.findLast(
      (gone) => gone.file === id && gone.names.includes(name),
    )?.hint;
  // The files that the new version does not have, and that stay with an edit.
  const keptPaths = new Set(
    removedFiles
      .filter(({ isEdited, file }) => isEdited && texts.has(file.path))
      .map(({ file }) => file.path),
  );
  /**
   * A file with the lines of the person can still have names that the new
   * version has in another file, or not at all. The project gets their new
   * files, because the agent moves the edits there. A note says which names
   * have no new place. Returns the new files, and their names.
   */
  const addKeptNameNotes = async ({
    id,
    path,
  }: Pick<ProjectFile, "id" | "path">) => {
    const moves = nameMoves.get(id);
    const nextNames = getExportedNames(getNextText(id) ?? "");
    const homes = new Map<FileId, string[]>();
    for (const name of getExportedNames(texts.get(path) ?? "")) {
      if (nextNames.has(name)) continue;
      const home = moves?.moved.get(name);
      if (home) {
        const obstacles = new Set(await findObstacles(home));
        if (obstacles.size) {
          const message = `${name} from ${path} has no new place, because these files are in the way of new ones: ${[...obstacles].join(", ")}.`;
          addNote("GONE", path, message);
          continue;
        }
        neededIds.add(home);
        homes.set(home, [...(homes.get(home) ?? []), name]);
      } else if (moves?.gone.has(name)) {
        const message = `${name} from ${path} has no new place.`;
        const hint = getGoneHint(id, name);
        addNote("GONE", path, hint ? `${message} ${hint}` : message);
      }
    }
    return homes;
  };
  /**
   * Says where the names of a file are now. The project gets their new files
   * too, because we do not look if its code uses them. So a file of the person
   * in the place of a new one does not stop the update.
   */
  const addNameNotes = async ({ id, path }: ProjectFile) => {
    if (keptPaths.has(path)) {
      // The conflict has the new files already, in `to`.
      await addKeptNameNotes({ id, path });
      return;
    }
    const names = getExportedNames(texts.get(path) ?? "");
    const oldNames = [...getExportedNames(code.get(path) ?? "")];
    const update = updates.find(({ file }) => file.path === path);
    if (update && !update.result.ok) {
      const homes = await addKeptNameNotes({ id, path });
      for (const [home, keptNames] of homes) {
        const verb = keptNames.length > 1 ? "are" : "is";
        // The lines of a conflict can also have old code of ours.
        const message = `${keptNames.join(", ")} from ${path} ${verb} in ${getPath(home, settings)} in the new version. If the user changed this code, make only their edit there. Then take the old code out of ${path}, and change the imports.`;
        addNote("MOVED", path, message);
      }
    }
    // A name of the person goes with the file when only the file is renamed.
    const newPath = update && update.path !== path ? update.path : undefined;
    const newNames = getExportedNames((newPath && texts.get(newPath)) ?? "");
    const movedNames = new Map<string, string[]>();
    for (const name of oldNames.filter((name) => !names.has(name))) {
      const movedId = nameMoves.get(id)?.moved.get(name);
      const home = movedId
        ? getPath(movedId, settings)
        : newNames.has(name) && newPath;
      if (!home) {
        const hint = getGoneHint(id, name);
        const message = `${name} from ${path} is gone.`;
        addNote("GONE", path, hint ? `${message} ${hint}` : message);
        continue;
      }
      // With the lines of the person, that file can be without the name.
      const isLost =
        updatedPaths.has(home) &&
        !getExportedNames(texts.get(home) ?? "").has(name);
      if (isLost) {
        const { result } = updates.find((update) => update.path === home) ?? {};
        const isNew =
          result?.ok === false && getExportedNames(result.texts.new).has(name);
        if (isNew) {
          const message = `${name} from ${path} is in ${home} when you bring in its new lines.`;
          addNote("MOVED", path, message);
          continue;
        }
        const message = `${name} from ${path} is gone, because ${home} has the lines of the user.`;
        addNote("GONE", path, message);
        continue;
      }
      movedNames.set(home, [...(movedNames.get(home) ?? []), name]);
    }
    for (const [home, names] of movedNames) {
      const what = `${names.join(", ")} from ${path}`;
      const verb = names.length > 1 ? "are" : "is";
      const homeId = ids.get(home);
      if (homeId) {
        const obstacles = new Set(await findObstacles(homeId));
        if (obstacles.size) {
          const message = `${what} ${verb} gone, because these files are in the way of new ones: ${[...obstacles].join(", ")}.`;
          addNote("GONE", path, message);
          continue;
        }
        neededIds.add(homeId);
      }
      addNote("MOVED", path, `${what} ${verb} in ${home} now.`);
    }
  };
  if (client === "mcp") {
    for (const file of ourFiles) {
      await addNameNotes(file);
    }
  }
  const addFile = (id: FileId) => {
    if (allIds.has(id)) return;
    if (isLeftOut(id)) return;
    allIds.add(id);
    for (const other of getNeededFiles(id, manifest)) {
      addFile(other);
    }
  };
  for (const id of neededIds) {
    addFile(id);
  }
  for (const { file, id, path } of updates) {
    const { manifest: oldManifest } = getPinned(file.id) ?? current;
    const before = getNeededFiles(file.id, oldManifest);
    const text = texts.get(path) ?? "";
    const imported = getImportedFiles(path, text, findNewImported);
    for (const other of getNeededFiles(id, manifest)) {
      // The person can have deleted the file, because an edit made it useless.
      const isUseless =
        missing.has(other) &&
        before.includes(other) &&
        !imported.has(getPath(other, settings));
      if (isUseless) continue;
      addFile(other);
    }
  }
  if (plusOnlyFiles.length) {
    const paths = plusOnlyFiles.map(({ path }) => path).join(", ");
    const isOne = plusOnlyFiles.length === 1;
    const message = `${paths} ${isOne ? "needs" : "need"} Ariakit Plus now, so the last free ${isOne ? "version stays" : "versions stay"}.`;
    notes.push({ code: "PLUS", message });
  }
  for (const id of missing) {
    if (allIds.has(id)) continue;
    if (!Object.hasOwn(manifest.files, id)) continue;
    const path = getPath(id, settings);
    addNote("NOT_FOUND", path, `${path} is not there, so it is not updated.`);
  }
  for (const { file } of removedFiles) {
    const { id, path, text } = file;
    if (!ownedPaths.has(path) || importedPaths.has(path)) continue;
    const { homes } = findHomes(text, nameMoves.get(id));
    const places = homes
      .filter((home) => allIds.has(home))
      .map((home) => getPath(home, settings))
      .join(", ");
    // Another package can import it, and this program reads only the project.
    const edit = client === "mcp" ? "the edit of the user" : "your edit";
    const nextStep = places
      ? `make ${edit} in ${places}, and then delete ${path}`
      : "you can delete it";
    const message = `No file of this project seems to import ${path} now. If nothing else uses it, ${nextStep}.`;
    addNote("UNUSED", path, message);
  }
  const newIds = [...allIds].filter((id) => !updatedIds.has(id)).sort();
  const inWay: string[] = [];
  /**
   * Does what `hasNewText` does, and collects the files that are in the way.
   */
  const checkNewPath = async (path: string, ourText: string) => {
    if (await hasNewText(path, ourText)) return true;
    inWay.push(...findInWay(path, ourText));
    return false;
  };
  for (const { file, id, path } of updates) {
    if (path === file.path) continue;
    await checkNewPath(path, getNextText(id) ?? "");
  }
  for (const id of newIds) {
    const path = getPath(id, settings);
    const ourText = getNextText(id);
    if (ourText == null) {
      throw new Error(`The new version has no text of ${id}`);
    }
    if (await checkNewPath(path, ourText)) continue;
    let formatted = await formatter?.format(path, ourText);
    if (formatter && formatted == null) {
      // Such as when the linter of this form fails, but not the formatter.
      const formats = await getFormats(path, ourText);
      formatted = formats[0];
    }
    const text = getText(formatted ?? ourText);
    texts.set(path, isCrlf ? text.replaceAll("\n", "\r\n") : text);
  }

  /**
   * Whether the next update would take the file for one of an earlier version.
   */
  const looksEarlier = async (id: FileId, path: string) => {
    const mine = texts.get(path);
    const nextText = getNextText(id);
    if (mine == null || nextText == null) return false;
    const getEarlier = async () => {
      const texts = await getEarlierTexts(id);
      const text = getCurrentText(id);
      if (text == null || current.version === next.version) return texts;
      return [...texts, { version: current.version, text }];
    };
    const base = { version: next.version, text: nextText };
    const { earlier } = await mergeFile({
      path,
      mine,
      base,
      getEarlier,
      next: nextText,
      formatters,
    });
    return earlier != null;
  };
  const mine: FileId[] = [];
  for (const { file, id, path } of updates) {
    const isChosen = chosenIds.has(file.id) || sides.get(file.path) === "mine";
    if (!isChosen) continue;
    if (!(await looksEarlier(id, path))) continue;
    mine.push(id);
  }

  const write: Plan["write"] = [];
  for (const [path, text] of texts) {
    const before = code.get(path) ?? null;
    if (text === before) continue;
    write.push({ path, text, before });
  }
  const remove: Plan["remove"] = [];
  for (const [path, before] of code) {
    if (texts.has(path)) continue;
    remove.push({ path, before });
  }

  /** A conflict with a side, as the project has it after the update. */
  const getSolvedConflict = (conflict: Conflict, side: Side): Conflict => {
    const update = updates.find(({ file }) => file.path === conflict.path);
    const path = update?.path ?? conflict.path;
    const before = getText(code.get(conflict.path) ?? "");
    const after = getText(texts.get(path) ?? before);
    const homes = conflict.to?.filter((id) => allIds.has(id));
    return {
      ...conflict,
      path,
      side,
      ...(conflict.to ? { to: homes } : {}),
      parts: conflict.parts.map((part) => ({
        ...part,
        line: findLine({
          line: part.line,
          before,
          after,
          hasNewLines: side === "new",
        }),
      })),
    };
  };
  const planConflicts = conflicts.map((conflict) => {
    const side = sides.get(conflict.path);
    return side ? getSolvedConflict(conflict, side) : conflict;
  });
  // The texts find the notes of a conflict by its path, which can be new.
  const planNotes = notes.map((note) => {
    if (note.code !== "FORMAT" && note.code !== "EARLIER") return note;
    const index = conflicts.findIndex(({ path }) => path === note.path);
    return { ...note, path: planConflicts[index]?.path ?? note.path };
  });

  mine.push(
    ...plusOnlyFiles.flatMap(({ id }) => (chosenIds.has(id) ? id : [])),
  );
  const isStyle = (id: FileId) => id.startsWith("styles/");
  const missingIds = [...missing].filter((id) =>
    Object.hasOwn(manifest.files, id),
  );
  return {
    ok: true,
    value: {
      write,
      remove,
      kept: kept.sort(),
      conflicts: planConflicts,
      notes: planNotes,
      files: [
        ...new Set([
          ...allIds,
          ...missingIds,
          ...plusOnlyFiles.map(({ id }) => id),
        ]),
      ].sort(),
      mine: mine.sort(),
      pinned: Object.fromEntries(
        plusOnlyFiles.flatMap(({ id }) => {
          const version = config.pinned?.[id] ?? config.version;
          // Without an entry, a file has the version of the project.
          return version === next.version ? [] : [[id, version]];
        }),
      ),
      presentFiles: [...allIds],
      addedStyles: newIds.filter(isStyle),
      removedStyles: ourFiles
        .filter(({ id, path }) => isStyle(id) && !texts.has(path))
        .map(({ id }) => id),
      inWay,
    },
  };
}
