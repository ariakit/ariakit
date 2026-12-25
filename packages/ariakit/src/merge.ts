// Brings one of our files in a project to a new version, and keeps the edits of
// the person. Nothing here reads or writes a file.
import { diff3Merge, diff3MergeRegions, diffIndices } from "node-diff3";
import type { Formatter, FormatText } from "./format.ts";
import type { Conflict } from "./protocol.ts";

/** Our text of one version, as `placeFiles` writes it into the project. */
export interface VersionText {
  version: string;
  text: string;
}

export interface MergeFileParams {
  /** The path from the project folder, for the formatters. */
  path: string;
  /** The text in the project. */
  mine: string;
  /**
   * Our text in the version of `ariakit.json`. Without it, that version does
   * not have the file.
   */
  base?: VersionText;
  /**
   * Returns our texts in the versions that the project had before, from the
   * oldest to the newest. They come from the server, so this is called only
   * when the person or a Git merge changed the file.
   */
  getEarlier?: () => Promise<VersionText[]>;
  /** Our text in the new version. */
  next: string;
  formatters?: Formatter[];
}

interface Merge {
  /** The version that the file was from, when it is not the one of `base`. */
  earlier?: string;
}

export interface CleanMerge extends Merge {
  ok: true;
  text: string;
  /**
   * False when the person changed nothing. It can be true when only the format
   * differs, such as in a project without a formatter that we know.
   */
  edited: boolean;
}

export interface ConflictingMerge extends Merge {
  ok: false;
  parts: Conflict["parts"];
  /** The text with this side in place of each conflict. */
  texts: Record<Side, string>;
  /**
   * True when only the format differs from our text. This ignores some
   * characters, such as commas, and an edit can be only that, so the person
   * must decide.
   */
  onlyFormat: boolean;
}

export type MergeResult = CleanMerge | ConflictingMerge;

export type Side = "mine" | "new";

export interface FileText {
  /** The text as it is in the project. */
  raw: string;
  /** With LF, without a byte order mark, and with a last line break. */
  text: string;
  hasMark: boolean;
  hasCrlf: boolean;
  hasLastBreak: boolean;
}

const MARK = "\uFEFF";

export function readText(raw: string): FileText {
  const hasMark = raw.startsWith(MARK);
  const content = hasMark ? raw.slice(MARK.length) : raw;
  const crlfCount = content.split("\r\n").length - 1;
  const lfCount = content.split("\n").length - 1 - crlfCount;
  const text = content.replace(/\r\n?/g, "\n");
  const hasLastBreak = text.endsWith("\n");
  return {
    raw,
    text: hasLastBreak ? text : `${text}\n`,
    hasMark,
    hasCrlf: crlfCount > lfCount,
    hasLastBreak,
  };
}

/** Writes a text with the line breaks and the mark of the file. */
export function writeText(text: string, file: FileText) {
  // The file can have mixed line breaks, and without a change it keeps them.
  if (text === file.text) return file.raw;
  const content = file.hasLastBreak ? text : text.replace(/\n$/, "");
  const lines = file.hasCrlf ? content.replaceAll("\n", "\r\n") : content;
  return file.hasMark ? `${MARK}${lines}` : lines;
}

/** Returns a text in one format, or undefined when the formatter fails. */
type Format = (text: string) => Promise<string | undefined>;

/** The format in which our texts come from the server. */
const keepFormat: Format = async (text) => text;

function createFormat(formatText: FormatText, path: string): Format {
  return async (text) => {
    const result = await formatText(path, text);
    return result == null ? undefined : readText(result).text;
  };
}

function formatTwice(format: Format): Format {
  return async (text) => {
    const result = await format(text);
    return result == null ? undefined : format(result);
  };
}

/** What the file in the project can be from, and what it becomes then. */
interface Candidate extends VersionText {
  next: string;
  format: Format;
}

/** Counts the changed lines, also the ones that only have another place. */
function countChangedLines(a: string, b: string) {
  return diffIndices(a.split("\n"), b.split("\n")).reduce(
    (count, { buffer1, buffer2 }) => count + buffer1[1] + buffer2[1],
    0,
  );
}

function countSameLines(a: string[], b: string[]) {
  const index = a.findIndex((line, i) => line !== b[i]);
  return index === -1 ? a.length : index;
}

function getWords(text: string) {
  return new Set(text.match(/[\w$-]+/g));
}

/** The places where both texts differ from the base, also in the same way. */
function getCommonChanges(a: string, base: string, b: string) {
  const regions = diff3Merge(a.split("\n"), base.split("\n"), b.split("\n"), {
    excludeFalseConflicts: false,
  });
  return regions.flatMap(({ conflict }) => conflict ?? []);
}

/**
 * Whether a text has at least one of our changes between two versions, also
 * when the person edited it.
 */
function hasChange(text: string, from: string, to: string) {
  const fromWords = getWords(from);
  return getCommonChanges(text, from, to).some(({ a, b, o }) => {
    if (a.length === b.length && countSameLines(a, b) === a.length) return true;
    const words = getWords(a.join("\n"));
    const hasWord = (word: string) => words.has(word);
    const oldWords = getWords(o.join("\n"));
    const newWords = [...getWords(b.join("\n"))].filter(
      (word) => !oldWords.has(word),
    );
    // An edited change still has our new words. One of them can be a word that
    // the file also has in other places, such as a number.
    if (newWords.length && newWords.every(hasWord)) return true;
    // A person can take out some of them. A few that are left prove nothing,
    // because a person can write them too.
    const rareWords = newWords.filter((word) => !fromWords.has(word));
    const keptWords = rareWords.filter(hasWord);
    return keptWords.length > 0 && keptWords.length >= rareWords.length / 2;
  });
}

/**
 * Whether the person deleted the code in each place that differs between two
 * versions. Where `from` has no code either, the text can be from it, and
 * nobody deleted anything.
 */
function hasDeletedChanges(text: string, from: string, to: string) {
  return getCommonChanges(text, to, from).every(
    ({ a, b }) => !a.length && b.length > 0,
  );
}

/** Of two candidates that are equally close, the last one counts. */
function findClosest(text: string, candidates: Candidate[]) {
  let closest: Candidate | undefined;
  let leastCount = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const count = countChangedLines(text, candidate.text);
    if (count > leastCount) continue;
    closest = candidate;
    leastCount = count;
  }
  return closest;
}

/**
 * Finds our text that the file is from. That is the closest one, but a person
 * can undo our changes, and then the file gets closer to an earlier version. A
 * file that still has another change of a later version is not from that one.
 * When the person deleted all places that differ, nothing in the file is from
 * the earlier version, so the later one counts.
 */
function findBase(
  text: string,
  candidates: Candidate[],
): Candidate | undefined {
  const closest = findClosest(text, candidates);
  if (!closest) return;
  const laterCandidates = candidates
    .slice(candidates.indexOf(closest))
    .filter(({ version }) => version !== closest.version);
  const isLater = laterCandidates.some(
    (candidate) =>
      candidate.format === closest.format &&
      (hasChange(text, closest.text, candidate.text) ||
        hasDeletedChanges(text, closest.text, candidate.text)),
  );
  if (!isLater) return closest;
  return findBase(text, laterCandidates);
}

/** Finds the name that a line of our files declares, also in a stylesheet. */
const declarationPattern =
  /^(?:export )?(?:async )?(?:const|let|function|class|type|interface|@[\w-]+) ([\w$-]+)/;

/** The names that lines declare at the top of a file. */
function getDeclaredNames(lines: string[]) {
  return lines.flatMap((line) => declarationPattern.exec(line)?.[1] ?? []);
}

/**
 * Merges three texts. Without a conflict, both sides of a region are the same.
 * Our version can have code that the person deleted in another place. For a
 * merge, that is only a new line of ours, so the code would come back. Here, it
 * is a conflict.
 */
function getMergeRegions(mine: string[], base: string[], next: string[]) {
  const mineChanges = diffIndices(base, mine);
  const nextChanges = diffIndices(base, next);
  const deletedNames = new Set(
    mineChanges.flatMap((change) => getDeclaredNames(change.buffer1Content)),
  );
  return diff3MergeRegions(mine, base, next).map((region) => {
    if (!region.stable) {
      return { a: region.aContent, b: region.bContent, index: region.aStart };
    }
    const lines = region.bufferContent;
    const sameLines = { a: lines, b: lines, index: 0 };
    if (region.buffer !== "b") return sameLines;
    const names = getDeclaredNames(lines);
    if (!names.some((name) => deletedNames.has(name))) return sameLines;
    const change = nextChanges.find(
      ({ buffer2 }) => buffer2[0] === region.bufferStart,
    );
    if (!change) return sameLines;
    // The person still has these lines of the base, after their own changes.
    let index = change.buffer1[0];
    for (const { buffer1, buffer2 } of mineChanges) {
      if (buffer1[0] >= change.buffer1[0]) break;
      index += buffer2[1] - buffer1[1];
    }
    return { a: change.buffer1Content, b: lines, index };
  });
}

function mergeTexts(mine: string, base: string, next: string) {
  const parts: Conflict["parts"] = [];
  const lines: Record<Side, string[]> = { mine: [], new: [] };
  const regions = getMergeRegions(
    mine.split("\n"),
    base.split("\n"),
    next.split("\n"),
  );
  for (const { a, b, index } of regions) {
    lines.mine.push(...a);
    lines.new.push(...b);
    // The region can start and end with lines that both sides have.
    const start = countSameLines(a, b);
    const end = countSameLines(
      a.slice(start).reverse(),
      b.slice(start).reverse(),
    );
    // The same change on both sides is no conflict.
    if (start === a.length && start === b.length) continue;
    parts.push({
      line: index + start + 1,
      mine: a.slice(start, a.length - end).join("\n"),
      new: b.slice(start, b.length - end).join("\n"),
    });
  }
  return {
    parts,
    texts: { mine: lines.mine.join("\n"), new: lines.new.join("\n") },
  };
}

/** Takes out what a formatter adds, removes, or replaces. */
function removeFormat(text: string) {
  return text.replace(/[\s"'`,;()]/g, "");
}

/**
 * Moves one file of ours to the new version.
 *
 * A file without an edit becomes our new text, and never has a conflict. Our
 * text can have the format of the project, so the formatters run on our texts
 * and not on the file. For each other file, the text of ours that it is from is
 * the base of a merge.
 *
 * For a file that differs, the formatters run on the file too. The project can
 * have other options than on the day when it formatted the file, and some
 * formatters change a text again in a second run. Then the file can have no
 * edit, or no conflict. An edited file without a conflict keeps its format.
 */
export async function mergeFile({
  path,
  mine,
  base,
  getEarlier,
  next,
  formatters = [],
}: MergeFileParams): Promise<MergeResult> {
  const file = readText(mine);
  const projectFormats = formatters.map((formatter) => {
    const format = createFormat(formatter.format, path);
    if (!formatter.formatOnly) return { format, formatOnly: format };
    return { format, formatOnly: createFormat(formatter.formatOnly, path) };
  });
  const ownFormats = projectFormats.map(({ format }) => format);
  // Of two formats with the same result, the last one counts. That must be the
  // first one of the project, which also our new files get.
  const allFormats = [keepFormat, ...ownFormats.toReversed()];

  const getCandidates = async (versions: VersionText[], formats: Format[]) => {
    const candidates = versions.flatMap(({ version, text }) =>
      formats.map(async (format): Promise<Candidate[]> => {
        const [baseText, nextText = next] = await Promise.all([
          format(text),
          format(next),
        ]);
        if (baseText == null) return [];
        return [{ version, text: baseText, next: nextText, format }];
      }),
    );
    return (await Promise.all(candidates)).flat();
  };

  const getEarlierVersion = (candidate?: Candidate): Merge => {
    if (!candidate) return {};
    if (candidate.version === base?.version) return {};
    return { earlier: candidate.version };
  };

  const getCleanMerge = (
    text: string,
    edited: boolean,
    candidate?: Candidate,
  ): CleanMerge => ({
    ok: true,
    text: writeText(text, file),
    edited,
    ...getEarlierVersion(candidate),
  });

  if (file.text === next) return getCleanMerge(next, false);

  // From here on, each step takes more time than the one before it.
  const current = base ? [base] : [];
  for (const format of [keepFormat, ...ownFormats]) {
    const candidates = await getCandidates(current, [format]);
    const same = candidates.findLast(({ text }) => text === file.text);
    if (same) return getCleanMerge(same.next, false, same);
  }

  // The file can have our new text already, such as after a Git merge.
  for (const { format } of projectFormats) {
    if (file.text !== (await format(next))) continue;
    return getCleanMerge(file.text, false);
  }

  // The current version is the last one, so it counts when an earlier one is as
  // close.
  const versions = [...((await getEarlier?.()) ?? []), ...current];

  const mergeWithBase = async (text: string, formats: Format[]) => {
    const candidates = await getCandidates(versions, formats);
    const origin = findBase(text, candidates);
    // Without any text of ours, each line that differs is a conflict.
    const base = origin?.text ?? "";
    const merge = mergeTexts(text, base, origin?.next ?? next);
    return { ...merge, origin, edited: base !== text };
  };

  const { parts, texts, origin, edited } = await mergeWithBase(
    file.text,
    allFormats,
  );
  if (!edited) return getCleanMerge(texts.new, false, origin);

  // The format that the file seems to have comes first.
  projectFormats.sort(
    (a, b) =>
      Number(b.format === origin?.format) - Number(a.format === origin?.format),
  );
  // The file can already have the fixes that only `format` makes.
  const formatted = projectFormats.map(({ format, formatOnly }) => ({
    getText: () => formatOnly(file.text),
    formats: [...new Set([formatOnly, format])].map(formatTwice),
  }));

  // Without an edit, the formatter makes the same text from the file and from
  // ours. Its options can depend on our own stylesheets, such as the order of
  // Tailwind classes, so its result is another one after our first files.
  for (const { getText, formats } of formatted) {
    const text = await getText();
    if (text == null) continue;
    const forms = versions.flatMap((version) =>
      formats.map(async (format) => ({
        version,
        format,
        text: await format(version.text),
      })),
    );
    const same = (await Promise.all(forms)).findLast(
      (form) => form.text === text,
    );
    if (!same) continue;
    // Only now, because most files that come here have an edit.
    const [candidate] = await getCandidates([same.version], [same.format]);
    if (candidate) return getCleanMerge(candidate.next, false, candidate);
  }

  if (!parts.length) return getCleanMerge(texts.new, true, origin);

  for (const { getText, formats } of formatted) {
    const text = await getText();
    if (text == null) continue;
    const merge = await mergeWithBase(text, formats);
    if (merge.parts.length) continue;
    return getCleanMerge(merge.texts.new, merge.edited, merge.origin);
  }

  const content = removeFormat(file.text);
  return {
    ok: false,
    parts,
    texts: {
      mine: writeText(texts.mine, file),
      new: writeText(texts.new, file),
    },
    onlyFormat: versions.some(({ text }) => removeFormat(text) === content),
    ...getEarlierVersion(origin),
  };
}
