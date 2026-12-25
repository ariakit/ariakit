// The forms that our files can have in a project: as its linters and its
// formatter write them.
import { findFormatters, findLinters } from "./format.ts";
import type {
  FindFormattersOptions,
  Formatter,
  FormatText,
  Linter,
  ProjectFormatter,
} from "./format.ts";

export interface WriteFormParams {
  path: string;
  text: string;
  linters: Linter[];
  formatter?: ProjectFormatter;
  hasTypes?: boolean;
}

/**
 * Fixes and formats a text as a project does it. A program that fails is in
 * `failed`, and the others still run.
 *
 * The linters also run after the formatter. With most options, they have
 * nothing to do then. When both disagree, no text passes both checks, and the
 * linters win, because the formatter of such a project is for other files.
 */
export async function writeForm({
  path,
  text,
  linters,
  formatter,
  hasTypes,
}: WriteFormParams) {
  const failed = new Set<string>();
  const run = async (title: string, format: FormatText, text: string) => {
    const result = await format(path, text);
    if (result == null) {
      failed.add(title);
    }
    return result ?? text;
  };
  const fix = async (text: string) => {
    let result = text;
    for (const { title, fix, fixWithTypes } of linters) {
      result = await run(title, hasTypes ? fixWithTypes : fix, result);
    }
    return result;
  };
  const fixed = await fix(text);
  if (!formatter) return { text: fixed, failed };
  const formatted = await run(formatter.title, formatter.format, fixed);
  if (formatted === fixed) return { text: fixed, failed };
  return { text: await fix(formatted), failed };
}

/**
 * All forms that our files can have with these programs. `add` writes the first
 * one. The others are there because a person can run only one of the programs,
 * and because `add` leaves out a program that fails.
 */
export function getForms(
  linters: Linter[],
  formatters: ProjectFormatter[],
): Formatter[] {
  if (!linters.length) return formatters;
  const titles = new Set(formatters.map(({ title }) => title));
  // The first way of each formatter is the one that `add` uses.
  const main = [...titles].map((title) =>
    formatters.find((formatter) => formatter.title === title),
  );
  const getForms = (hasTypes: boolean) =>
    [...main, undefined].map((formatter): Formatter => {
      const programs = [...linters, ...(formatter ? [formatter] : [])];
      const names = programs.map(({ title }) => title);
      return {
        name: [...names, ...(hasTypes ? ["types"] : [])].join(" and "),
        format: async (path, text) => {
          const params = { path, text, linters, formatter, hasTypes };
          const { text: result, failed } = await writeForm(params);
          return failed.size ? undefined : result;
        },
        // The code of a person gets no fixes.
        formatOnly: formatter?.format ?? (async (_path, text) => text),
      };
    });
  const forms = [...getForms(false), ...formatters];
  const hasTypes = linters.some(
    ({ fix, fixWithTypes }) => fix !== fixWithTypes,
  );
  return hasTypes ? [...forms, ...getForms(true)] : forms;
}

export function findForms(project: string, options?: FindFormattersOptions) {
  return getForms(
    findLinters(project, options),
    findFormatters(project, options),
  );
}
