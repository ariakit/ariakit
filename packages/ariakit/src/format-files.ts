// Gives our files the format of the project, before the program writes them.
import { getForms, writeForm } from "./format-forms.ts";
import { findFormatters, findFormatterTitles, findLinters } from "./format.ts";
import type {
  FindFormattersOptions,
  FormatText,
  Linter,
  ProjectFormatter,
} from "./format.ts";
import { readText, replaceUnedited, writeText } from "./merge.ts";
import type { Client } from "./protocol.ts";

/** How long the programs can take for all files together, in milliseconds. */
interface MaxTimes {
  /** With the linters. */
  fix: number;
  /** Without a linter, or again without them after `fix`. */
  format: number;
}

/**
 * A call of the MCP server has 45 seconds, and it also needs some of them for
 * the request. In the terminal, a person sees what runs and can stop it, so a
 * slow linter gets more time. `format.ts` also has a limit for one text.
 */
const maxTimes: Record<Client, MaxTimes> = {
  cli: { fix: 300_000, format: 20_000 },
  mcp: { fix: 20_000, format: 15_000 },
};

const listFormat = new Intl.ListFormat("en");
const orFormat = new Intl.ListFormat("en", { type: "disjunction" });

/** For a text without the line breaks and the mark of its file. */
function getText(raw: string) {
  return readText(raw).text;
}

interface FormatLikeParams {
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
async function formatLike({ path, text, before, formats }: FormatLikeParams) {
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
  client: Client;
  times?: MaxTimes;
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

interface Programs {
  linters: Linter[];
  formatters: ProjectFormatter[];
}

function getFilesText([path = "", ...others]: string[]) {
  if (!others.length) return path;
  return `${others.length + 1} files, such as ${path}`;
}

/**
 * Fixes and formats new files of ours with the linters and the formatter of the
 * project. With two formatters, or when a program fails, its part is left out,
 * because a person can run it later.
 */
export function createFileFormat(
  project: string,
  { client, signal, onFormat, times = maxTimes[client] }: FileFormatOptions,
) {
  const linterTitles = findLinters(project).map(({ title }) => title);
  const formatterTitles = findFormatterTitles(project);
  const [formatterTitle = ""] = formatterTitles;
  const hasOneFormatter = formatterTitles.length === 1;
  const getFormatter = (formatters: ProjectFormatter[]) =>
    hasOneFormatter
      ? formatters.find(({ title }) => title === formatterTitle)
      : undefined;
  const isFormatterInstalled = !!getFormatter(findFormatters(project));
  /** The files that a program could not read, by its title. */
  const failedPaths = new Map<string, Set<string>>();
  /** The programs that ran when the time was over. No file gets them. */
  const slowTitles = new Set<string>();
  /** Files that can have a form of the project, but nobody can see it. */
  const unknownPaths = new Set<string>();

  const addFailed = (title: string, path: string) => {
    const paths = failedPaths.get(title) ?? new Set();
    failedPaths.set(title, paths.add(path));
  };

  // The time starts with the first text, because a request can be slow too.
  const findPrograms = (hasLinters: boolean): Programs => {
    const time = hasLinters ? times.fix : times.format;
    // The timer keeps its signal. In Node.js before 22.16, `AbortSignal.any`
    // does not, so `AbortSignal.timeout` can be gone before the time is over.
    const limit = new AbortController();
    setTimeout(() => limit.abort(), time).unref();
    const signals = [limit.signal, ...(signal ? [signal] : [])];
    const options = { signal: AbortSignal.any(signals), onFormat };
    return {
      linters: hasLinters ? findLinters(project, options) : [],
      formatters: findFormatters(project, options),
    };
  };

  let programs: Programs | undefined;
  const getPrograms = () => {
    programs ??= findPrograms(linterTitles.length > 0);
    return programs;
  };

  const formatFiles = async (files: NewFile[]) => {
    const { linters, formatters } = getPrograms();
    const formatter = getFormatter(formatters);
    const results = files.map(async ({ path, text, before, canRead }) => {
      if (before == null) {
        const params = { path, text, linters, formatter };
        const form = await writeForm(params);
        if (canRead?.(form.text) !== false) return { path, ...form };
        // The text does not say which of the programs it was.
        const programs = [...linters, ...(formatter ? [formatter] : [])];
        const titles = programs.map(({ title }) => title);
        return { path, text, failed: new Set(titles) };
      }
      const formats = formatter ? [formatter.format] : [];
      const formatted = await formatLike({ path, text, before, formats });
      return { path, text: formatted ?? text, failed: new Set<string>() };
    });
    return Promise.all(results);
  };

  /**
   * When the time is over, all files stay without the linters, and then also
   * without the formatter. A part of them in another form would be worse.
   */
  const formatInTime = async (files: NewFile[]) => {
    try {
      return await formatFiles(files);
    } catch {
      signal?.throwIfAborted();
      const { linters, formatters } = getPrograms();
      const formatter = getFormatter(formatters);
      const slow = linters.length ? linters : formatter ? [formatter] : [];
      for (const { title } of slow) {
        slowTitles.add(title);
      }
      programs = linters.length
        ? findPrograms(false)
        : { linters: [], formatters: [] };
      return;
    }
  };

  const getNewFilesText = (paths: string[]) => {
    if (!paths.length) return;
    const getFailed = (title: string) =>
      paths.filter((path) => failedPaths.get(title)?.has(path));
    const isDone = (title: string) => getFailed(title).length < paths.length;
    const problems: string[] = [];
    if (hasOneFormatter && !isFormatterInstalled) {
      problems.push(
        `${formatterTitle} is not in node_modules, so our files have our own format.`,
      );
    }
    // Their fixes are a matter of style, so this is no problem of our files.
    for (const title of linterTitles) {
      const failed = getFailed(title);
      if (!failed.length) continue;
      problems.push(
        `${title} did not run on ${getFilesText(failed)}. You can run it later.`,
      );
    }
    const unformatted = hasOneFormatter ? getFailed(formatterTitle) : [];
    if (unformatted.length) {
      const subject = unformatted.length > 1 ? "they have" : "this file has";
      problems.push(
        `${formatterTitle} could not format ${getFilesText(unformatted)}, so ${subject} our own format.`,
      );
    }
    if (formatterTitles.length > 1) {
      problems.push(
        `This project has ${listFormat.format(formatterTitles)}, so our files have our own format. Format them with the one that you use.`,
      );
    }
    const fixTitles = linterTitles.filter(isDone);
    const hasFormat = isFormatterInstalled && isDone(formatterTitle);
    const done = [
      fixTitles.length && `fixed with ${listFormat.format(fixTitles)}`,
      hasFormat && `formatted with ${formatterTitle}`,
    ].filter((text) => typeof text === "string");
    const [first = "", ...others] = done.join(" and ");
    const doneText = first && `${first.toUpperCase()}${others.join("")}.`;
    return [doneText, ...problems].filter(Boolean).join(" ");
  };

  return {
    /**
     * All forms that our files can have in this project. They have no limit for
     * all files together, because without its form, a file looks edited.
     */
    getForms() {
      const options = { signal, onFormat };
      return getForms(
        findLinters(project, options),
        findFormatters(project, options),
      );
    },

    /** Returns the new texts by their paths. */
    async format(files: NewFile[]) {
      const texts = new Map(files.map(({ path, text }) => [path, text]));
      const results =
        (await formatInTime(files)) ??
        (await formatInTime(files)) ??
        (await formatFiles(files));
      for (const { path, text, failed } of results) {
        texts.set(path, text);
        for (const title of [...slowTitles, ...failed]) {
          addFailed(title, path);
        }
      }
      return texts;
    },

    /**
     * True when the programs of the project can make the text of the file,
     * which is `before`, from ours. A person can run one that `format` does not
     * use, such as `biome check`.
     */
    async isFormatted({ path, text, before }: NewFile & { before: string }) {
      const { linters, formatters } = getPrograms();
      const forms = getForms(linters, formatters);
      try {
        const unedited = await replaceUnedited({
          path,
          mine: before,
          base: text,
          next: text,
          formatters: forms,
        });
        if (unedited != null) return true;
        // The first form is the one that `add` writes when nothing fails. Its
        // result is there already, so this runs nothing again.
        const [form] = forms;
        const isMissing = formatterTitles.length > 0 && !formatters.length;
        const isUnknown = form && (await form.format(path, text)) == null;
        if (isMissing || isUnknown || slowTitles.size) {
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
      const texts = [getNewFilesText(paths)];
      if (unknownPaths.size) {
        const titles = orFormat.format([...linterTitles, ...formatterTitles]);
        const files = getFilesText([...unknownPaths]);
        texts.push(
          `${titles} did not run on ${files}, so a difference there can be only the format.`,
        );
      }
      return texts.filter(Boolean).join(" ") || undefined;
    },
  };
}

export type FileFormat = ReturnType<typeof createFileFormat>;
