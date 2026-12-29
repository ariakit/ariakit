// Compares the texts of our files, and keeps the edits of the person. Nothing
// here reads or writes a file.
import { diff3MergeRegions, diffIndices } from "node-diff3";
import type { Formatter, FormatText } from "./format.ts";
import type { Conflict } from "./protocol.ts";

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

/** Counts the changed lines, also the ones that only have another place. */
export function countChangedLines(a: string, b: string) {
  return diffIndices(a.split("\n"), b.split("\n")).reduce(
    (count, { buffer1, buffer2 }) => count + buffer1[1] + buffer2[1],
    0,
  );
}

function countSameLines(a: string[], b: string[]) {
  const index = a.findIndex((line, i) => line !== b[i]);
  return index === -1 ? a.length : index;
}

/** Merges three texts, and shows both sides of each conflict. */
export function mergeTexts(mine: string, base: string, next: string) {
  const parts: Conflict["parts"] = [];
  const lines: Record<Side, string[]> = { mine: [], new: [] };
  const regions = diff3MergeRegions(
    mine.split("\n"),
    base.split("\n"),
    next.split("\n"),
  );
  for (const region of regions) {
    if (region.stable) {
      lines.mine.push(...region.bufferContent);
      lines.new.push(...region.bufferContent);
      continue;
    }
    const { aContent: a, bContent: b, aStart: index } = region;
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
export function removeFormat(text: string) {
  return text.replace(/[\s"'`,;()]/g, "");
}

/** The lines that the person changed in a file of ours. */
export function findEdits(text: string, ourText: string): Conflict["parts"] {
  const lines = text.split("\n");
  return diffIndices(ourText.split("\n"), lines).map(({ buffer2 }) => {
    const [start, count] = buffer2;
    const mine = lines.slice(start, start + count).join("\n");
    return { line: start + 1, mine, new: "" };
  });
}

interface FindLineParams {
  line: number;
  before: string;
  after: string;
  /** Whether new lines directly before this one belong to its conflict. */
  hasNewLines: boolean;
}

/** Finds where a line of a text is after a change of the text. */
export function findLine({ line, before, after, hasNewLines }: FindLineParams) {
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

/** Returns a text in one format, or undefined when the formatter fails. */
type Format = (text: string) => Promise<string | undefined>;

function createFormat(formatText: FormatText, path: string): Format {
  return async (text) => {
    const result = await formatText(path, text);
    return result == null ? undefined : readText(result).text;
  };
}

export interface ReplaceUneditedParams {
  /** The path from the project folder, for the formatters. */
  path: string;
  /** The text in the project. */
  mine: string;
  /** Our text that the file is from. */
  base: string;
  /** Our new text. */
  next: string;
  formatters: Formatter[];
}

/**
 * Returns our new text for a file, or undefined when the person edited it.
 *
 * Our text can have the format of the project, so the formatters run on our
 * texts first. They run on the file only when that is not enough. The project
 * can have other options than on the day when it formatted the file, and some
 * formatters change a text again in a second run.
 */
export async function replaceUnedited({
  path,
  mine,
  base,
  next,
  formatters,
}: ReplaceUneditedParams) {
  const file = readText(mine);
  if (file.text === next) return mine;
  const forms = formatters.map((formatter) => {
    const format = createFormat(formatter.format, path);
    if (!formatter.formatOnly) return { format, formatOnly: format };
    return { format, formatOnly: createFormat(formatter.formatOnly, path) };
  });
  if (file.text === base) {
    // The first form is the one that `add` writes. It can have nothing to
    // change in our old text, and still change the new one.
    const [form] = forms;
    const isFormatted = file.text === (await form?.format(base));
    const text = isFormatted ? await form?.format(next) : undefined;
    return writeText(text ?? next, file);
  }
  // From here on, each step takes more time than the one before it.
  for (const { format } of forms) {
    if (file.text !== (await format(base))) continue;
    return writeText((await format(next)) ?? next, file);
  }
  // The file can have our new text already, such as after a Git merge.
  for (const { format } of forms) {
    if (file.text === (await format(next))) return mine;
  }
  for (const { format, formatOnly } of forms) {
    const text = await formatOnly(file.text);
    if (text == null) continue;
    // The file can already have the fixes that only `format` makes.
    for (const run of new Set([format, formatOnly])) {
      const formatted = await run(base);
      if (formatted == null || text !== (await run(formatted))) continue;
      const result = await run(next);
      return writeText((result && (await run(result))) ?? next, file);
    }
  }
  return;
}
