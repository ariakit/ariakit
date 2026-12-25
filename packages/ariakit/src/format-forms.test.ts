import { expect, test } from "vitest";
import { getForms } from "./format-forms.ts";
import type { FormatText, Linter, ProjectFormatter } from "./format.ts";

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
    "a prettier",
    "a prettier once",
    "a ESLint types prettier",
    "a ESLint types",
  ]);
  expect(getForms([], formatters)).toEqual(formatters);
});

test("the code of a person gets no fixes", async () => {
  const formatters = [createFormatter("prettier", "Prettier")];
  const forms = getForms([createLinter("ESLint")], formatters);
  const texts = forms.map(({ format, formatOnly = format }) =>
    formatOnly(path, "a"),
  );
  expect(await Promise.all(texts)).toEqual(["a prettier", "a", "a prettier"]);
});
