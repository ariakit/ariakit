import { expect, test } from "vitest";
import { getForms } from "./format-forms.ts";
import type { FormatText, Linter, ProjectFormatter } from "./format.ts";
import { mergeFile } from "./merge.ts";

const path = "a.ts";

const createFormat =
  (mark: string): FormatText =>
  async (_path, text) =>
    text.includes(mark) ? text : `${text} ${mark}`;

function createLinter(title: string, hasTypes = false): Linter {
  const fix = createFormat(title);
  const fixWithTypes = hasTypes ? createFormat(`${title} types`) : fix;
  return { title, fix, fixWithTypes };
}

function createFormatter(name: string, title: string): ProjectFormatter {
  return { name, title, format: createFormat(name) };
}

test("the form that `add` writes is the first one", async () => {
  const formatters = [
    createFormatter("prettier", "Prettier"),
    createFormatter("prettier once", "Prettier"),
  ];
  const forms = getForms([createLinter("ESLint", true)], formatters);
  const texts = forms.map(({ format }) => format(path, "a"));
  expect(await Promise.all(texts)).toEqual([
    "a ESLint prettier",
    "a ESLint",
    "a ESLint prettier",
    "a prettier",
    "a prettier once",
    "a ESLint types prettier",
    "a ESLint types",
    "a ESLint types prettier",
  ]);
  expect(getForms([], formatters)).toEqual(formatters);
});

test("the code of a person gets no fixes", async () => {
  const formatters = [createFormatter("prettier", "Prettier")];
  const forms = getForms([createLinter("ESLint")], formatters);
  const texts = forms.map(({ format, formatOnly = format }) =>
    formatOnly(path, "a"),
  );
  const formatted = "a prettier";
  expect(await Promise.all(texts)).toEqual([
    formatted,
    "a",
    formatted,
    formatted,
  ]);
});

test("a person can run the formatter after a linter that disagrees", async () => {
  // Only the linter can sort the names, and both want other quotes.
  const fix: FormatText = async (_path, text) =>
    text.replaceAll('"', "'").replace("b, a", "a, b");
  const linter: Linter = { title: "ESLint", fix, fixWithTypes: fix };
  const formatter: ProjectFormatter = {
    name: "prettier",
    title: "Prettier",
    format: async (_path, text) => text.replaceAll("'", '"'),
  };
  const base = `import { b, a } from "x";\nconst one = 1;\n`;
  const next = base.replace("one = 1", "one = 2");
  const merge = (mine: string) =>
    mergeFile({
      path,
      mine,
      base: { version: "1", text: base },
      next,
      formatters: getForms([linter], [formatter]),
    });
  const sorted = (text: string) => text.replace("b, a", "a, b");
  const result = { ok: true, edited: false };
  for (const quote of ['"', "'"]) {
    const write = (text: string) => sorted(text).replaceAll('"', quote);
    const text = write(next);
    expect(await merge(write(base))).toMatchObject({ ...result, text });
  }
});
