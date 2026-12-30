import { expect, test } from "vitest";
import { findFormatters } from "./format.ts";
import type { Formatter } from "./format.ts";
import { findEdits, findLine, mergeTexts, replaceUnedited } from "./merge.ts";
import { createFormatProject } from "./test-utils/format-project.ts";

const path = "src/components/ui/button.tsx";

const oldText = `import { splitProps } from "./utils/split-props.ts";
import { frame } from "./frame.styles.ts";
import { button } from "./button.styles.ts";

/** The space between two buttons. */
export const space = "1rem";

/** Renders a button. */
export function Button(props) {
  const [variantProps, rest] = splitProps(props, button, frame);
  return <button {...button.jsx(variantProps)} {...rest} />;
}

export const sizes = ["small", "medium", "large"];

export const label = "Button";
`;

const newText = oldText
  .replace(
    `import { button } from "./button.styles.ts";\n`,
    `import { edge } from "./edge.ts";
import { button } from "./button.styles.ts";\n`,
  )
  .replace("button, frame);", "button, frame, edge);");

function replace(text: string, from: string, to: string) {
  if (!text.includes(from)) throw new Error(`The text has no ${from}`);
  return text.replace(from, to);
}

/** An edit in the last line, which the new version does not change. */
function edit(text: string) {
  return replace(text, "label = ", "label: string = ");
}

/** A formatter without a process. It counts its runs. */
function createFormatter(
  name: string,
  format: (text: string) => string | undefined,
  formatOnly?: (text: string) => string | undefined,
) {
  const texts: string[] = [];
  const formatter: Formatter = {
    name,
    format: async (_path, text) => {
      texts.push(text);
      return format(text);
    },
  };
  if (formatOnly) {
    formatter.formatOnly = async (_path, text) => formatOnly(text);
  }
  return { ...formatter, texts };
}

const singleQuotes = (text: string) => text.replaceAll('"', "'");
const noSemicolons = (text: string) => text.replaceAll(";\n", "\n");

// As Biome does in `check`, but not in `format`.
function sortImports(text: string) {
  const lines = text.split("\n");
  const count = lines.indexOf("");
  return [...lines.slice(0, count).sort(), ...lines.slice(count)].join("\n");
}

interface ReplaceParams {
  next?: string;
  formatters?: Formatter[];
}

/** Our new text for the file, or undefined when it has an edit. */
function replaceFile(mine: string, params: ReplaceParams = {}) {
  const { next = newText, formatters = [] } = params;
  return replaceUnedited({ path, mine, base: oldText, next, formatters });
}

test("a merge keeps the edits of the person", () => {
  const edit = (text: string) =>
    replace(replace(text, '"1rem"', '"2rem"'), '"medium", ', "");
  const text = edit(newText);
  expect(mergeTexts(edit(oldText), oldText, newText)).toEqual({
    parts: [],
    texts: { mine: text, new: text },
  });
});

test("the same change on both sides is no conflict", () => {
  const change = (text: string) =>
    replace(text, "button, frame);", "button, frame, edge);");
  const text = edit(newText);
  expect(mergeTexts(edit(change(oldText)), oldText, newText)).toEqual({
    parts: [],
    texts: { mine: text, new: text },
  });
});

test("changes of the same lines are a conflict with both sides", () => {
  const edit = (text: string) =>
    replace(replace(text, "props, button, frame", "props, frame"), "1rem", "0");
  const mine = edit(oldText);
  const line = "  const [variantProps, rest] = splitProps(props,";
  expect(mergeTexts(mine, oldText, newText)).toEqual({
    parts: [
      {
        line: 10,
        mine: `${line} frame);`,
        new: `${line} button, frame, edge);`,
      },
    ],
    texts: {
      mine: replace(
        replace(newText, "button, frame, edge", "frame"),
        "1rem",
        "0",
      ),
      new: replace(newText, "1rem", "0"),
    },
  });
  expect(mine.split("\n")[9]).toBe(`${line} frame);`);
});

test("a conflict has only the lines that differ", () => {
  // Both sides have the comments, so the region of the merge has them too.
  const replaceLine = (text: string, value: string) =>
    replace(
      text,
      `export const label = "Button";`,
      `// A label\nexport const label = "${value}";\n// The end`,
    );
  const [mine, next] = ["Mine", "New"].map((value) =>
    replaceLine(oldText, value),
  );
  expect(mergeTexts(mine ?? "", oldText, next ?? "").parts).toEqual([
    {
      line: 17,
      mine: `export const label = "Mine";`,
      new: `export const label = "New";`,
    },
  ]);
});

test("deleted lines are one side of a conflict", () => {
  const text = "  return <button {...button.jsx(variantProps)} {...rest} />;\n";
  const mine = replace(oldText, text, "");
  const next = replace(oldText, "{...rest} />", "{...rest} data-button />");
  expect(mergeTexts(mine, oldText, next)).toMatchObject({
    parts: [
      { line: 11, mine: "", new: expect.stringContaining("data-button") },
    ],
    texts: { mine },
  });
});

test("finds the lines of an edit", () => {
  const edited = edit(newText);
  const line = edited.split("\n").findIndex((line) => line.includes("label"));
  expect(findEdits(edited, newText)).toEqual([
    { line: line + 1, mine: `export const label: string = "Button";`, new: "" },
  ]);
});

test("finds the place of a line after a change", () => {
  const [before, after] = ["a\nb\nc\n", "a\nx\ny\nb\nd\n"];
  const find = (line: number, hasNewLines = false) =>
    findLine({ line, before, after, hasNewLines });
  expect([1, 2, 3].map((line) => find(line))).toEqual([1, 4, 5]);
  // The new lines before it belong to it.
  expect(find(2, true)).toBe(2);
});

test("a file without an edit becomes our new text", async () => {
  const formatter = createFormatter("prettier", singleQuotes);
  const formatters = [formatter];
  // The project already has the new text, such as after a Git merge.
  expect(await replaceFile(newText, { formatters })).toBe(newText);
  expect(formatter.texts).toEqual([]);
  expect(await replaceFile(oldText)).toBe(newText);
  // Nobody formatted the file.
  expect(await replaceFile(oldText, { formatters })).toBe(newText);
  expect(await replaceFile(edit(oldText), { formatters })).toBeUndefined();
});

test.each([
  { name: "CRLF", write: (text: string) => text.replaceAll("\n", "\r\n") },
  { name: "a byte order mark", write: (text: string) => `\uFEFF${text}` },
  {
    name: "no last line break",
    write: (text: string) => text.replace(/\n$/, ""),
  },
  {
    name: "all of them",
    write: (text: string) =>
      `\uFEFF${text.replace(/\n$/, "").replaceAll("\n", "\r\n")}`,
  },
])("a file with $name stays like that", async ({ write }) => {
  expect(await replaceFile(write(oldText))).toBe(write(newText));
  expect(await replaceFile(write(edit(oldText)))).toBeUndefined();
});

test("a file with mixed line breaks gets the ones of most lines", async () => {
  const mixed = replace(oldText.replaceAll("\n", "\r\n"), "\r\n", "\n");
  expect(await replaceFile(mixed)).toBe(newText.replaceAll("\n", "\r\n"));
  const mostlyLf = replace(oldText, "\n", "\r\n");
  expect(await replaceFile(mostlyLf)).toBe(newText);
  // Without a change for the file, it keeps its bytes.
  expect(await replaceFile(mixed, { next: oldText })).toBe(mixed);
});

test("a file that the project formatted gets our new text in that format", async () => {
  const formatters = [
    createFormatter("prettier", singleQuotes),
    createFormatter("oxfmt", noSemicolons),
  ];
  for (const format of [singleQuotes, noSemicolons]) {
    const mine = format(oldText);
    expect(await replaceFile(mine, { formatters })).toBe(format(newText));
    expect(await replaceFile(edit(mine), { formatters })).toBeUndefined();
    // Such as after a Git merge. Here, `ariakit.json` is older than the file.
    const next = format(newText);
    expect(await replaceFile(next, { formatters })).toBe(next);
  }
});

test("the order of the lines says which formatter ran", async () => {
  const formatters = [
    createFormatter("biome check", (text) => sortImports(singleQuotes(text))),
    createFormatter("biome format", singleQuotes),
  ];
  for (const { format } of formatters) {
    const mine = (await format(path, oldText)) ?? "";
    const next = await format(path, newText);
    expect(await replaceFile(mine, { formatters })).toBe(next);
  }
});

test("the first of two formats with the same result counts", async () => {
  // Only the new text looks different in both of them.
  const addNote = (text: string) =>
    text.includes("edge")
      ? replace(text, "export const sizes", "// format\nexport const sizes")
      : text;
  expect(oldText).not.toContain("edge");
  const formatters = [
    createFormatter("biome format", (text) => addNote(singleQuotes(text))),
    createFormatter("biome check", singleQuotes),
  ];
  const mine = singleQuotes(oldText);
  const next = addNote(singleQuotes(newText));
  expect(await replaceFile(mine, { formatters })).toBe(next);
});

test.each([
  { problem: "fails for each text", format: () => undefined },
  {
    problem: "fails for the new text",
    format: (text: string) =>
      text.includes("edge") ? undefined : singleQuotes(text),
  },
  {
    problem: "fails for the old text",
    format: (text: string) =>
      text.includes("edge") ? singleQuotes(text) : undefined,
  },
])("goes on when a formatter $problem", async ({ format }) => {
  const formatters = [createFormatter("prettier", format)];
  expect(await replaceFile(edit(oldText), { formatters })).toBeUndefined();
  expect(await replaceFile(oldText, { formatters })).toBe(newText);
  // The project can have the format from a day when the formatter worked.
  const formatted = format(oldText);
  if (!formatted) return;
  expect(await replaceFile(formatted, { formatters })).toBe(newText);
});

test("a formatter that changes its own text again is no edit", async () => {
  // Each run adds a space, as Prettier does with some comments in CSS files.
  const formatters = [
    createFormatter("prettier", (text) =>
      text.replace(/^ {0,3}(?=return)/gm, "$& "),
    ),
  ];
  const format = (text: string, times: number) =>
    text.replace(/^ +(?=return)/gm, " ".repeat(2 + times));
  const next = replace(newText, "{...rest} />", "{...rest} data-button />");
  // The project ran it two times, and one run on our text is not enough.
  const mine = format(oldText, 2);
  expect(await replaceFile(mine, { next, formatters })).toBe(format(next, 2));
});

test("other options of the formatter are no edit", async () => {
  // The project had single quotes on the day when it formatted the file.
  const formatters = [
    createFormatter("prettier", (text) =>
      noSemicolons(text.replaceAll("'", '"')),
    ),
  ];
  const next = replace(newText, '"1rem"', '"2rem"');
  const options = { next, formatters };
  const mine = singleQuotes(oldText);
  expect(await replaceFile(mine, options)).toBe(noSemicolons(next));
  expect(await replaceFile(edit(mine), options)).toBeUndefined();
});

test("the order of the classes is no edit", async () => {
  // It can be another one before our stylesheets are there.
  const sort = (text: string) =>
    text.replace(/\[.+\]/g, (list) =>
      list.includes('"large"') ? '["large", "medium", "small"]' : list,
    );
  const formatters = [createFormatter("prettier", sort)];
  const mine = replace(oldText, `"small", "medium"`, `"medium", "small"`);
  expect(await replaceFile(mine, { formatters })).toBe(sort(newText));
  expect(await replaceFile(edit(mine), { formatters })).toBeUndefined();
});

test("with other options, the formatter that ran on the file counts", async () => {
  const indent = (text: string) => text.replace(/^ {2}(?! )/gm, "    ");
  const formatters = [
    createFormatter("biome format", indent),
    createFormatter("biome check", (text) => sortImports(indent(text))),
  ];
  // The sorted imports would be an edit for the other formatter.
  const mine = sortImports(oldText);
  const next = sortImports(indent(newText));
  expect(await replaceFile(mine, { formatters })).toBe(next);
});

test("the lint fixes of a formatter do not hide an edit", async () => {
  const fix = (text: string) => text.replace(": string", "");
  const formatters = [
    createFormatter(
      "biome check",
      (text) => fix(singleQuotes(text)),
      singleQuotes,
    ),
  ];
  expect(await replaceFile(edit(oldText), { formatters })).toBeUndefined();
});

test("a file of another day can have the lint fixes or not", async () => {
  const fix = (text: string) => text.replace(/["']medium["'], /, "");
  // The project had single quotes on the day when it formatted the file.
  const format = (text: string) => noSemicolons(text.replaceAll("'", '"'));
  const formatters = [
    createFormatter("biome check", (text) => fix(format(text)), format),
  ];
  const next = replace(oldText, `"large"`, `"large", "huge"`);
  for (const change of [fix, (text: string) => text]) {
    const mine = singleQuotes(change(oldText));
    const text = format(change(next));
    expect(await replaceFile(mine, { next, formatters })).toBe(text);
  }
});

test.each([
  { name: "prettier", packageName: "prettier", runs: true },
  { name: "prettier", packageName: "prettier", runs: false },
  { name: "oxfmt", packageName: "oxfmt", runs: true },
  { name: "oxfmt", packageName: "oxfmt", runs: false },
  { name: "biome format", packageName: "@biomejs/biome", runs: true },
  { name: "biome check", packageName: "@biomejs/biome", runs: true },
  { name: "biome check", packageName: "@biomejs/biome", runs: false },
])(
  "updates a file of a project with $name (it ran on the file: $runs)",
  async ({ name, packageName, runs }) => {
    using project = createFormatProject(
      {
        "package.json": { devDependencies: { [packageName]: "*" } },
        ".prettierrc": { semi: false, singleQuote: true, tabWidth: 4 },
        ".oxfmtrc.json": { semi: false, singleQuote: true, tabWidth: 4 },
      },
      [packageName],
    );
    const formatters = findFormatters(project.path);
    const format = async (text: string) => {
      if (!runs) return text;
      const formatter = formatters.find((formatter) => formatter.name === name);
      const result = await formatter?.format(path, text);
      if (!result) throw new Error(`${name} failed`);
      return result;
    };
    const formattedOld = await format(oldText);
    expect(formattedOld !== oldText).toBe(runs);
    expect(await replaceFile(formattedOld, { formatters })).toBe(
      await format(newText),
    );
    const edited = replace(oldText, "1rem", "calc(1rem + 1px)");
    expect(
      await replaceFile(await format(edited), { formatters }),
    ).toBeUndefined();
  },
);
