import { expect, test } from "vitest";
import { findFormatters } from "./format.ts";
import type { Formatter } from "./format.ts";
import { mergeFile } from "./merge.ts";
import type { MergeFileParams } from "./merge.ts";
import {
  createFormatProject,
  getFakePrettier,
} from "./test-utils/format-project.ts";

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
const wrapSpace = (text: string) =>
  text.replace(`space = "1rem";`, `space =\n  "1rem";`);

function merge(mine: string, params: Partial<MergeFileParams> = {}) {
  return mergeFile({
    path,
    mine,
    base: { version: "2", text: oldText },
    next: newText,
    ...params,
  });
}

test("a file without an edit becomes our new text", async () => {
  const formatter = createFormatter("prettier", singleQuotes);
  const getEarlier = () => Promise.reject(new Error("Nobody needs them"));
  expect(await merge(oldText, { formatters: [formatter], getEarlier })).toEqual(
    { ok: true, text: newText, edited: false },
  );
  // The project already has the new text, such as after a Git merge.
  expect(await merge(newText, { formatters: [formatter], getEarlier })).toEqual(
    { ok: true, text: newText, edited: false },
  );
  expect(formatter.texts).toEqual([]);
});

test("a file with an edit keeps it", async () => {
  const edit = (text: string) =>
    replace(replace(text, '"1rem"', '"2rem"'), '"medium", ', "");
  expect(await merge(edit(oldText))).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
  });
});

test("the same change on both sides is no conflict", async () => {
  const change = (text: string) =>
    replace(text, "button, frame);", "button, frame, edge);");
  expect(await merge(edit(change(oldText)))).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
  });
});

test("changes of the same lines are a conflict with both sides", async () => {
  const edit = (text: string) =>
    replace(replace(text, "props, button, frame", "props, frame"), "1rem", "0");
  const mine = edit(oldText);
  const result = await merge(mine);
  const line = "  const [variantProps, rest] = splitProps(props,";
  expect(result).toEqual({
    ok: false,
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
    onlyFormat: false,
  });
  expect(mine.split("\n")[9]).toBe(`${line} frame);`);
});

test("a conflict has only the lines that differ", async () => {
  // Both sides have the comments, so the region of the merge has them too.
  const replaceLine = (text: string, value: string) =>
    replace(
      text,
      `export const label = "Button";`,
      `// A label\nexport const label = "${value}";\n// The end`,
    );
  const result = await merge(replaceLine(oldText, "Mine"), {
    next: replaceLine(oldText, "New"),
  });
  expect(result).toMatchObject({
    parts: [
      {
        line: 17,
        mine: `export const label = "Mine";`,
        new: `export const label = "New";`,
      },
    ],
  });
});

test.each([
  {
    name: "next to its place",
    base: "const mix = 5;\nconst amount = 3;\n\nuse();\n",
    mine: "const mix = 5;\n\nuse();\n",
    next: "const mix = 5;\n\n/** The amount. */\nexport const amount = 3;\n\nuse();\n",
    part: { line: 3, mine: "" },
  },
  {
    name: "in place of other code",
    base: "@utility box {\n}\n\nstart {\n}\nnext {\n}\nend {\n}\n",
    mine: "start {\n  mine: 1;\n}\nnext {\n}\nend {\n}\n",
    next: "start {\n}\nnext {\n}\n@utility box {\n}\n",
    part: { line: 6, mine: "end {" },
  },
  {
    name: "that the person moved",
    base: "async function box() {}\none();\ntwo();\nend();\n",
    mine: "one();\ntwo();\nend();\nasync function box() {}\n",
    next: "one();\nexport async function box() {}\ntwo();\nend();\n",
    part: { line: 2, mine: "" },
  },
])("a conflict shows deleted code $name", async (params) => {
  const { mine, next, part } = params;
  const base = { version: "2", text: params.base };
  const result = await merge(mine, { base, next });
  expect(result).toMatchObject({ ok: false, parts: [part], texts: { mine } });
});

test("deleted code is no conflict when only other code is new", async () => {
  const constants = "const mix = 5;\nconst amount = 3;\n\nuse();\nend();\n";
  const base = { version: "2", text: constants };
  const mine = constants.replace("const amount = 3;\n", "");
  const next = mine.replace("use();", "const other = 1;\n\nuse();");
  const result = await merge(`${mine}mine();\n`, { base, next });
  expect(result).toMatchObject({ ok: true, text: `${next}mine();\n` });
  // The person moved the code to the same line that our version changed.
  const moved = await merge("a();\nb();\nc();\nlet x;\nd();\nend();\n", {
    base: {
      version: "2",
      text: "let x;\nstart();\na();\nb();\nc();\nd();\nend();\n",
    },
    next: "let x;\nstart();\na();\nB();\nc();\nd();\nend();\n",
  });
  const text = "a();\nB();\nc();\nlet x;\nd();\nend();\n";
  expect(moved).toMatchObject({ ok: true, text });
});

test("deleted lines are one side of a conflict", async () => {
  const text = "  return <button {...button.jsx(variantProps)} {...rest} />;\n";
  const result = await merge(replace(oldText, text, ""), {
    next: replace(oldText, "{...rest} />", "{...rest} data-button />"),
  });
  expect(result).toMatchObject({
    parts: [
      { line: 11, mine: "", new: expect.stringContaining("data-button") },
    ],
    texts: { mine: replace(oldText, text, "") },
  });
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
  expect(await merge(write(oldText))).toEqual({
    ok: true,
    text: write(newText),
    edited: false,
  });
  expect(await merge(write(edit(oldText)))).toEqual({
    ok: true,
    text: write(edit(newText)),
    edited: true,
  });
  const change = (text: string) => replace(text, "button, frame", "frame");
  const conflict = await merge(change(oldText));
  if (conflict.ok) throw new Error("Expected a conflict");
  expect(await merge(write(change(oldText)))).toEqual({
    ...conflict,
    texts: {
      mine: write(conflict.texts.mine),
      new: write(conflict.texts.new),
    },
  });
});

test("a file with mixed line breaks gets the ones of most lines", async () => {
  const mixed = replace(oldText.replaceAll("\n", "\r\n"), "\r\n", "\n");
  expect(await merge(mixed)).toMatchObject({
    text: newText.replaceAll("\n", "\r\n"),
  });
  const mostlyLf = replace(oldText, "\n", "\r\n");
  expect(await merge(mostlyLf)).toMatchObject({ text: newText });
  // Without a change for the file, it keeps its bytes.
  expect(await merge(mixed, { next: oldText })).toEqual({
    ok: true,
    text: mixed,
    edited: false,
  });
  const edited = replace(mixed, "1rem", "2rem");
  expect(await merge(edited, { next: oldText })).toEqual({
    ok: true,
    text: edited,
    edited: true,
  });
});

test("a file that the project formatted gets our new text in that format", async () => {
  const formatters = [
    createFormatter("prettier", singleQuotes),
    createFormatter("oxfmt", noSemicolons),
  ];
  expect(await merge(noSemicolons(oldText), { formatters })).toEqual({
    ok: true,
    text: noSemicolons(newText),
    edited: false,
  });
  expect(await merge(edit(singleQuotes(oldText)), { formatters })).toEqual({
    ok: true,
    text: edit(singleQuotes(newText)),
    edited: true,
  });
});

test("a file can already have our new text in the format of the project", async () => {
  // Such as after a Git merge. Here, `ariakit.json` is older than the file.
  const formatters = [
    createFormatter("prettier", singleQuotes),
    createFormatter("oxfmt", noSemicolons),
  ];
  for (const base of [undefined, { version: "2", text: oldText }]) {
    for (const format of [singleQuotes, noSemicolons]) {
      const mine = format(newText);
      expect(await merge(mine, { base, formatters })).toEqual({
        ok: true,
        text: mine,
        edited: false,
      });
    }
  }
});

test("a file that nobody formatted keeps our format", async () => {
  const formatters = [
    createFormatter("prettier", (text) => singleQuotes(noSemicolons(text))),
  ];
  expect(await merge(edit(oldText), { formatters })).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
  });
});

// As Biome does in `check`, but not in `format`.
function sortImports(text: string) {
  const lines = text.split("\n");
  const count = lines.indexOf("");
  return [...lines.slice(0, count).sort(), ...lines.slice(count)].join("\n");
}

test("the order of the lines says which formatter ran", async () => {
  const formatters = [
    createFormatter("biome check", (text) => sortImports(singleQuotes(text))),
    createFormatter("biome format", singleQuotes),
  ];
  for (const { format } of formatters) {
    const formattedOld = (await format(path, oldText)) ?? "";
    const formattedNew = (await format(path, newText)) ?? "";
    expect(await merge(edit(formattedOld), { formatters })).toEqual({
      ok: true,
      text: edit(formattedNew),
      edited: true,
    });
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
  for (const change of [edit, (text: string) => text]) {
    expect(
      await merge(change(singleQuotes(oldText)), { formatters }),
    ).toMatchObject({ text: change(addNote(singleQuotes(newText))) });
  }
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
  expect(await merge(edit(oldText), { formatters })).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
  });
  // The project can have the format from a day when the formatter worked.
  const formatted = format(oldText);
  if (!formatted) return;
  expect(await merge(formatted, { formatters })).toEqual({
    ok: true,
    text: newText,
    edited: false,
  });
});

test("a formatter that changes its own text again is no conflict", async () => {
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
  expect(await merge(format(oldText, 2), { next, formatters })).toEqual({
    ok: true,
    text: format(next, 2),
    edited: false,
  });
});

test("one run of Prettier adds no conflict to the one of an edit", async () => {
  // As with some of our stylesheets, a second run changes the text again.
  using project = createFormatProject({
    "package.json": { devDependencies: { prettier: "*" } },
    ...getFakePrettier(`(text) =>
      text.includes("rem')")
        ? text.replace("('", "'").replace("')", "'")
        : text.replace(/"(.rem)"/, "('$1')")`),
  });
  const formatters = findFormatters(project.path);
  const [, once] = formatters;
  const formatted = (await once?.format(path, oldText)) ?? "";
  expect(formatted).toContain(`space = ('1rem')`);
  const mine = replace(formatted, `"large"`, `"huge"`);
  const next = replace(
    replace(newText, `"1rem"`, `"2rem"`),
    `"large"`,
    `"larger"`,
  );
  expect(await merge(mine, { next, formatters })).toMatchObject({
    ok: false,
    parts: [{ mine: `export const sizes = ["small", "medium", "huge"];` }],
  });
});

test("other options of the formatter are no conflict", async () => {
  // The project had single quotes on the day when it formatted the file.
  const formatters = [
    createFormatter("prettier", (text) =>
      noSemicolons(text.replaceAll("'", '"')),
    ),
  ];
  const next = replace(newText, '"1rem"', '"2rem"');
  expect(
    await merge(singleQuotes(edit(oldText)), { next, formatters }),
  ).toEqual({ ok: true, text: noSemicolons(edit(next)), edited: true });
});

test("with other options, the formatter that ran on the file counts", async () => {
  const indent = (text: string) => text.replace(/^ {2}(?! )/gm, "    ");
  const formatters = [
    createFormatter("biome format", indent),
    createFormatter("biome check", (text) => sortImports(indent(text))),
  ];
  const next = replace(oldText, "button, frame);", "button);");
  expect(await merge(sortImports(oldText), { next, formatters })).toEqual({
    ok: true,
    text: sortImports(indent(next)),
    // The sorted imports would be an edit for the other formatter.
    edited: false,
  });
});

test("the lint fixes of a formatter do not remove an edit", async () => {
  const fix = (text: string) => text.replace(": string", "");
  const formatters = [
    createFormatter(
      "biome check",
      (text) => fix(singleQuotes(text)),
      singleQuotes,
    ),
  ];
  const next = replace(oldText, `"Button"`, `"New"`);
  // The edit is in the line that the new version changes.
  expect(await merge(edit(oldText), { next, formatters })).toMatchObject({
    ok: false,
    parts: [{ mine: `export const label: string = "Button";` }],
  });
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
    expect(await merge(mine, { next, formatters })).toEqual({
      ok: true,
      text: format(change(next)),
      edited: false,
    });
  }
});

test("other options are no edit, also without a conflict", async () => {
  // Such as the order of Tailwind classes, before our stylesheets are there.
  const sort = (text: string) =>
    text.replace(/\[.+\]/g, (list) =>
      list.includes('"large"') ? '["large", "medium", "small"]' : list,
    );
  const formatters = [createFormatter("prettier", sort)];
  const next = replace(oldText, "1rem", "2rem");
  const other = replace(oldText, `"small", "medium"`, `"medium", "small"`);
  expect(await merge(other, { next, formatters })).toEqual({
    ok: true,
    text: sort(next),
    edited: false,
  });
  expect(await merge(edit(other), { next, formatters })).toEqual({
    ok: true,
    text: edit(replace(other, "1rem", "2rem")),
    edited: true,
  });
});

test("a conflict shows the file as it is, without the format of today", async () => {
  const formatters = [createFormatter("prettier", singleQuotes)];
  const edit = (text: string) => replace(text, "1rem", "0");
  const next = replace(newText, "1rem", "2rem");
  expect(await merge(edit(oldText), { next, formatters })).toEqual({
    ok: false,
    parts: [
      {
        line: 6,
        mine: 'export const space = "0";',
        new: 'export const space = "2rem";',
      },
    ],
    texts: { mine: edit(newText), new: next },
    onlyFormat: false,
  });
});

test("finds a file that is from an earlier version", async () => {
  const text1 = replace(oldText, `"large"`, `"large", "huge"`);
  const text2 = replace(text1, "1rem", "1em");
  const getEarlier = async () => [
    { version: "1", text: text1 },
    { version: "2", text: text2 },
  ];
  // Here, the new version is the one that the project has already.
  const params = { base: { version: "3", text: newText }, getEarlier };
  const formatters = [createFormatter("prettier", singleQuotes)];

  expect(await merge(text1, params)).toEqual({
    ok: true,
    text: newText,
    edited: false,
    earlier: "1",
  });
  expect(await merge(edit(text2), params)).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
    earlier: "2",
  });
  expect(
    await merge(edit(singleQuotes(text2)), { ...params, formatters }),
  ).toEqual({
    ok: true,
    text: edit(singleQuotes(newText)),
    edited: true,
    earlier: "2",
  });
  // These edits are not our changes after version 2: one deletes a line that we
  // changed, and one looks like the format of the project.
  const sizes = `export const sizes = ["small", "medium", "large", "huge"];\n`;
  expect(await merge(replace(text2, sizes, ""), params)).toMatchObject({
    earlier: "2",
  });
  expect(
    await merge(replace(text2, `"Button"`, "'Button'"), {
      ...params,
      formatters,
    }),
  ).toMatchObject({ ok: true, earlier: "2" });
  const conflict = replace(text2, `"large", "huge"`, `"large", "giant"`);
  expect(await merge(conflict, params)).toMatchObject({
    ok: false,
    earlier: "2",
  });
  // An edit alone does not make a file look old.
  expect(await merge(edit(newText), params)).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
  });
});

test("a person can undo one of our changes", async () => {
  const undo = (text: string) =>
    replace(
      text,
      `export const sizes = ["small", "medium", "large"];`,
      `export const sizes = [\n  "small",\n  "large",\n];`,
    );
  // Without the undone lines, a file is closer to version 0 than to its own
  // version, because the other changes are smaller.
  const text0 = replace(undo(oldText), "1rem", "1em");
  const text1 = replace(oldText, "Renders a button", "A button");
  const params = {
    getEarlier: async () => [
      { version: "0", text: text0 },
      { version: "1", text: text1 },
    ],
    formatters: [createFormatter("prettier", singleQuotes)],
  };
  expect(await merge(undo(oldText), params)).toEqual({
    ok: true,
    text: undo(newText),
    edited: true,
  });
  expect(await merge(singleQuotes(undo(oldText)), params)).toEqual({
    ok: true,
    text: singleQuotes(undo(newText)),
    edited: true,
  });
  expect(await merge(undo(text1), params)).toEqual({
    ok: true,
    text: undo(newText),
    edited: true,
    earlier: "1",
  });
  // The formatter never ran on the file. It changes nothing in version 0, so
  // that text is the closest one with and without the format.
  expect(
    await merge(undo(oldText), {
      ...params,
      formatters: [createFormatter("prettier", wrapSpace)],
    }),
  ).toEqual({ ok: true, text: undo(newText), edited: true });
});

test("a person can undo one of our changes and edit the others", async () => {
  // Our changes since version 0 are in two places.
  const text0 = replace(
    replace(oldText, "1rem", "1em"),
    "The space between two buttons",
    "Space",
  );
  const getEarlier = async () => [{ version: "0", text: text0 }];
  const change = (text: string) =>
    replace(
      replace(text, "1rem", "1em"),
      "between two buttons",
      "between two large buttons",
    );
  expect(await merge(change(oldText), { getEarlier })).toEqual({
    ok: true,
    text: change(newText),
    edited: true,
  });
  // A file of version 0, where the person wrote one of our new words.
  const oldFile = replace(text0, "Space.", "Space of two icons.");
  expect(await merge(oldFile, { getEarlier })).toMatchObject({
    ok: false,
    earlier: "0",
    parts: [
      {
        mine: `/** Space of two icons. */\nexport const space = "1em";`,
        new: `/** The space between two buttons. */\nexport const space = "1rem";`,
      },
    ],
  });
});

test("a changed word can also be in another place of the file", async () => {
  const text = `const count = 1;
const first = 0;
const second = 0;

const size = "1rem";

const third = 0;
`;
  const base = text.replaceAll("= 0", "= 1");
  // The person took out two of our three changes, and edited the third one. The
  // file already had a `1` before, in the line of `count`.
  const mine = replace(text, "third = 0", "third = 1 + offset");
  const getEarlier = async () => [{ version: "0", text }];
  const next = replace(base, "1rem", "2rem");
  const result = await merge(mine, {
    base: { version: "1", text: base },
    getEarlier,
    next,
  });
  expect(result).toMatchObject({
    ok: true,
    edited: true,
    text: replace(mine, "1rem", "2rem"),
  });
  expect(result).not.toHaveProperty("earlier");
});

test("an edit of an older file can look like our change", async () => {
  const text = `const icon = "gap-2";

const style = "flex";

const size = "1rem";
`;
  const base = replace(replace(text, "flex", "grid gap-2"), "1rem", "2rem");
  // Our other new word is not there, and this one is also in another place.
  const mine = replace(text, "flex", "flex gap-2");
  const result = await merge(mine, {
    base: { version: "1", text: base },
    getEarlier: async () => [{ version: "0", text }],
    next: base,
  });
  expect(result).toMatchObject({
    ok: false,
    earlier: "0",
    parts: [
      {
        mine: `const style = "flex gap-2";`,
        new: `const style = "grid gap-2";`,
      },
    ],
    texts: { mine: replace(mine, "1rem", "2rem") },
  });
});

test("a person can delete the code around one of our changes", async () => {
  const comment = "/** The space between two buttons. */\n";
  const space = `${comment}export const space = "1rem";\n\n`;
  const deleteSpace = (text: string) => replace(text, space, "");
  // Without the comment, version 0 has fewer lines that the person deleted.
  const text0 = replace(oldText, comment, "");
  const getEarlier = async () => [{ version: "0", text: text0 }];
  for (const next of [newText, oldText]) {
    expect(await merge(deleteSpace(oldText), { getEarlier, next })).toEqual({
      ok: true,
      text: deleteSpace(next),
      edited: true,
    });
  }
  // Nobody deleted code here. Version 0 never had the comment.
  expect(await merge(edit(text0), { getEarlier })).toEqual({
    ok: true,
    text: edit(newText),
    edited: true,
    earlier: "0",
  });
  // The other place that we changed shows that this file is from version 0.
  const label = (text: string) => replace(text, `= "Button"`, `= "A button"`);
  const oldFile = replace(label(text0), `export const space = "1rem";\n\n`, "");
  expect(
    await merge(oldFile, {
      getEarlier: async () => [{ version: "0", text: label(text0) }],
    }),
  ).toMatchObject({ earlier: "0" });
});

test("the format of a file is not one of our changes", async () => {
  // Version 1 has a line in the format that the project gives to version 0.
  const text1 = wrapSpace(replace(oldText, "Renders a button", "A button"));
  const params = {
    base: { version: "1", text: text1 },
    getEarlier: async () => [{ version: "0", text: oldText }],
    formatters: [createFormatter("prettier", wrapSpace)],
  };
  expect(await merge(wrapSpace(oldText), params)).toEqual({
    ok: true,
    text: wrapSpace(newText),
    edited: false,
    earlier: "0",
  });
  expect(await merge(edit(wrapSpace(oldText)), params)).toEqual({
    ok: true,
    text: edit(wrapSpace(newText)),
    edited: true,
    earlier: "0",
  });
});

test("the version of the project counts when an earlier one is as close", async () => {
  const getEarlier = async () => [{ version: "1", text: oldText }];
  const mine = edit(oldText);
  expect(await merge(mine, { getEarlier })).not.toHaveProperty("earlier");
});

test("a file that is in no known version is a conflict", async () => {
  const mine = edit(oldText);
  expect(await merge(mine, { base: undefined })).toMatchObject({
    ok: false,
    texts: { mine, new: newText },
  });
});

test("says when only the format of a file differs", async () => {
  const mine = singleQuotes(noSemicolons(oldText));
  expect(await merge(mine)).toMatchObject({ ok: false, onlyFormat: true });
  const getEarlier = async () => [{ version: "1", text: oldText }];
  const base = { version: "2", text: replace(oldText, "1rem", "2rem") };
  expect(await merge(mine, { base, getEarlier })).toMatchObject({
    ok: false,
    onlyFormat: true,
  });
  const edited = edit(mine);
  expect(await merge(edited)).toMatchObject({ ok: false, onlyFormat: false });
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
    expect(await merge(formattedOld, { formatters })).toEqual({
      ok: true,
      text: await format(newText),
      edited: false,
    });
    const edit = (text: string) =>
      replace(text, "1rem", "calc(1rem + 1px)").replace(/^/, "// Mine\n");
    expect(await merge(await format(edit(oldText)), { formatters })).toEqual({
      ok: true,
      text: await format(edit(newText)),
      edited: true,
    });
  },
);
