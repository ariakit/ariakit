// Gives our files the format of the project, before the program writes them.
import { findFormatters, findFormatterTitles } from "./format.ts";
import type {
  FindFormattersOptions,
  FormatText,
  ProjectFormatter,
} from "./format.ts";
import { mergeFile, readText, writeText } from "./merge.ts";

/**
 * For all files together, in milliseconds. A call of the MCP server has 45
 * seconds, and it also needs some of them for the request.
 */
const MAX_TIME = 20_000;

const listFormat = new Intl.ListFormat("en");

/** For a text without the line breaks and the mark of its file. */
function getText(raw: string) {
  return readText(raw).text;
}

export interface FormatLikeParams {
  path: string;
  text: string;
  /** The text of the file before the change. */
  before: string;
  formats: FormatText[];
}

/**
 * Formats a text as the file was before. Returns nothing when the file had none
 * of these formats. A formatter that cannot read the file from before says
 * nothing about it.
 */
export async function formatLike({
  path,
  text,
  before,
  formats,
}: FormatLikeParams) {
  const file = readText(before);
  for (const format of formats) {
    const formatted = await format(path, file.text);
    if (formatted != null && getText(formatted) !== file.text) continue;
    const result = await format(path, getText(text));
    if (result == null) continue;
    return writeText(getText(result), file);
  }
  return;
}

export interface FileFormatOptions extends Pick<
  FindFormattersOptions,
  "signal" | "onFormat"
> {
  /** For all files together, in milliseconds. */
  timeout?: number;
}

interface NewFile {
  path: string;
  text: string;
  /**
   * The text of a file that is there already and can have lines of a person. It
   * gets a format only when it had the same one before, so that no other line
   * changes.
   */
  before?: string | null;
  /** False for a format that the program cannot read, so it stays out. */
  canRead?: (text: string) => boolean;
}

function getFilesText([path = "", ...others]: string[]) {
  if (!others.length) return path;
  return `${others.length + 1} files, such as ${path}`;
}

function getFailedText(title: string, paths: string[]) {
  if (!paths.length) return;
  const subject = paths.length > 1 ? "they have" : "this file has";
  return `${title} could not format ${getFilesText(paths)}, so ${subject} our own format.`;
}

function joinSentences(...sentences: Array<string | false | undefined>) {
  return sentences.filter(Boolean).join(" ") || undefined;
}

/**
 * Formats new files of ours with the formatter of the project. With two of
 * them, or when it fails, a text stays as it is, because a person can format
 * the files later.
 */
export function createFileFormat(
  project: string,
  { signal, onFormat, timeout = MAX_TIME }: FileFormatOptions = {},
) {
  const titles = findFormatterTitles(project);
  const [title] = titles;
  const failedPaths = new Set<string>();
  /** Files that can have a format of the project, but nobody can see it. */
  const unknownPaths = new Set<string>();
  let isInstalled = false;
  let foundFormatters: ProjectFormatter[] | undefined;

  const getFormatters = () => {
    if (foundFormatters) return foundFormatters;
    // The time starts with the first text, because a request can be slow too.
    // The timer keeps its signal. In Node.js before 22.16, `AbortSignal.any`
    // does not, so `AbortSignal.timeout` can be gone before the time is over.
    const limit = new AbortController();
    setTimeout(() => limit.abort(), timeout).unref();
    const signals = [limit.signal, ...(signal ? [signal] : [])];
    foundFormatters = findFormatters(project, {
      signal: AbortSignal.any(signals),
      onFormat,
    });
    return foundFormatters;
  };

  const getNewFilesText = (paths: string[]) => {
    if (!title) return;
    if (!paths.length) return;
    if (titles.length > 1) {
      return `This project has ${listFormat.format(titles)}, so our files have our own format. Format them with the one that you use.`;
    }
    if (!isInstalled) {
      return `${title} is not in node_modules, so our files have our own format.`;
    }
    const failed = paths.filter((path) => failedPaths.has(path));
    const isDone = failed.length < paths.length;
    return joinSentences(
      isDone && `Formatted with ${title}.`,
      getFailedText(title, failed),
    );
  };

  return {
    /** Returns the new texts by their paths. */
    async format(files: NewFile[]) {
      const texts = new Map(files.map(({ path, text }) => [path, text]));
      if (titles.length !== 1) return texts;
      const formatter = getFormatters().find(
        (formatter) => formatter.title === title,
      );
      if (!formatter) return texts;
      isInstalled = true;
      const { format } = formatter;
      const results = files.map(async ({ path, text, before, canRead }) => {
        if (before == null) {
          const formatted = await format(path, text);
          if (formatted == null) return { path };
          if (canRead?.(formatted) === false) return { path };
          return { path, text: formatted };
        }
        const params = { path, text, before, formats: [format] };
        return { path, text: (await formatLike(params)) ?? text };
      });
      try {
        for (const { path, text } of await Promise.all(results)) {
          if (text == null) {
            failedPaths.add(path);
          } else {
            texts.set(path, text);
          }
        }
      } catch {
        signal?.throwIfAborted();
        // The time is over. A part of the files in another format would be
        // worse than all of them in ours.
        for (const { path } of files) {
          failedPaths.add(path);
        }
      }
      return texts;
    },

    /**
     * True when any formatter of the project makes the text of the file from
     * ours. A person can run one that `format` does not use, such as
     * `biome check`.
     */
    async isFormatted({ path, text, before }: NewFile) {
      if (before == null) return false;
      const formatters = getFormatters();
      try {
        const result = await mergeFile({
          path,
          mine: before,
          base: { version: "", text },
          next: text,
          formatters,
        });
        if (result.ok && !result.edited) return true;
        // Each result is there already, so this runs nothing again.
        const formats = formatters.map(({ format }) => format(path, text));
        const isKnown = (await Promise.all(formats)).some(Boolean);
        if (titles.length && !isKnown) {
          unknownPaths.add(path);
        }
        return false;
      } catch {
        signal?.throwIfAborted();
        unknownPaths.add(path);
        return false;
      }
    },

    /** Says in one line what happened to these new files, and to old ones. */
    getMessage(paths: string[]) {
      const unknown = [...unknownPaths];
      return joinSentences(
        getNewFilesText(paths),
        unknown.length > 0 &&
          `${listFormat.format(titles)} did not run on ${getFilesText(unknown)}, so a difference there can be only the format.`,
      );
    },
  };
}

export type FileFormat = ReturnType<typeof createFileFormat>;
