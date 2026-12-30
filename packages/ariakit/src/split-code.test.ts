import { expect, test } from "vitest";
import {
  addExport,
  addNamedExport,
  getUsedNames,
  hasExport,
  removeExport,
  splitCode,
} from "./split-code.ts";

const code = `"use client";
// The imports.
import type { ComponentProps } from "react";
import {
  cv,
} from "clava";

/** The styles. */
export const button = cv({
  class: "a",

  // A comment inside.
  variants: {},
});

const x = 1;
export function getValue(value: string): string;
export function getValue(value: number): string;
export function getValue(value: unknown) {
  return String(value);
}

export default function Example() {
  return <Button />;
}

export * from "./other.ts";
// The end.
`;

test("cuts code into its imports and its statements", () => {
  const { head, blocks } = splitCode("button.tsx", code);
  expect(head.map(({ text }) => text.split("\n")[0])).toEqual([
    '"use client";',
    "// The imports.",
    "import {",
  ]);
  expect(blocks.map(({ id }) => id)).toEqual([
    "button",
    "x",
    "getValue",
    "Example",
    "export from ./other.ts",
    "the last comment",
  ]);
  expect(blocks[0]?.text).toMatch(/^\/\*\* The styles\. \*\/\nexport const/);
  expect(blocks[2]?.text.match(/export function/g)).toHaveLength(3);
});

test("no text is lost", () => {
  const { head, blocks } = splitCode("button.tsx", code);
  const texts = [...head, ...blocks].map(({ text }) => text);
  const getLines = (text: string) => text.split("\n").filter(Boolean);
  expect(getLines(texts.join("\n"))).toEqual(getLines(code));
});

test("a comment at the start of a line does not cut a function", () => {
  const code = `function getValue(value: string) {
  const unit = value.at(-1);
//  if (unit === "%") {
//    return value;
//  }

  return unit;
}

// The next one.
const next = 1;
`;
  const { blocks } = splitCode("ui.ts", code);
  expect(blocks.map(({ id }) => id)).toEqual(["getValue", "next"]);
  expect(`${blocks.map(({ text }) => text).join("\n\n")}\n`).toBe(code);
});

test("a template literal is a part of its statement", () => {
  const code = `const css = \`
body {}

// no comment
html {}
\`;

const quote = text.replace(/\`/g, "\`");

const next = \`a\`;
`;
  const { blocks } = splitCode("ui.ts", code);
  expect(blocks.map(({ id }) => id)).toEqual(["css", "quote", "next"]);
  expect(`${blocks.map(({ text }) => text).join("\n\n")}\n`).toBe(code);
});

test.each([
  "<a href={`/users/${id}`}>{name}</a>",
  "<img src={`/img/${id}.png`} />",
  '<div id="a" className={`p-2 ${open ? "block" : "hidden"}`} />',
  '<div className={cx("a", `b ${c ? "d" : ""}`)} />',
  "<p>It's {a / b} of `c`</p>",
])("%s does not hide what follows", (line) => {
  const code = `function A() {
  return ${line};
}

function B() {}
`;
  const { blocks } = splitCode("button.tsx", code);
  expect(blocks.map(({ id }) => id)).toEqual(["A", "B"]);
});

test("reads the names of declarations and of lists", () => {
  const code = `export const { a, b: [c = 1, ...d], ...e } = value;
export default function F() {}
export {
  // The button.
  Button,
  type ButtonProps,
  Card as Box,
};
export { other } from "./other.ts";
`;
  const { blocks } = splitCode("button.tsx", code);
  expect(blocks.map(({ names, exports }) => ({ names, exports }))).toEqual([
    { names: ["a", "c", "d", "e"], exports: ["a", "c", "d", "e"] },
    { names: ["F"], exports: ["default"] },
    { names: [], exports: ["Button", "ButtonProps", "Box"] },
    { names: [], exports: ["other"] },
  ]);
});

test("names the line of a syntax error", () => {
  expect(() =>
    splitCode("src/ui/button.tsx", "const a = 1;\nconst b = {\n"),
  ).toThrow(
    "src/ui/button.tsx has a syntax error in line 3, so nobody can tell your code from ours. Correct it first.",
  );
});

test("cuts CSS into its rules", () => {
  const css = `@import "./ui.css";
@source ".";

/* The frame. */
@utility ui-frame {
  padding: 1px;
}
/* one */ .button {
}
.button {
  color: red;
}
a,
:where(.link) {
  color: blue;
}
@media (width > 1px) {
  a {
  }
}
`;
  const { head, blocks } = splitCode("ui.css", css);
  expect(head).toHaveLength(2);
  expect(blocks.map(({ id }) => id)).toEqual([
    "@utility ui-frame",
    ".button",
    ".button #2",
    "a, :where(.link)",
    "@media (width > 1px)",
  ]);
});

test("cuts CSS in any format", () => {
  const rules = [
    '/* one */ .a { content: "}"; }',
    ".b\n{\ncolor: red;\n@media print {\ncolor: blue;\n}\n}",
    "/* two */\n.c {\n  color: red;\n} /* three */",
    ".d{color:red}",
    // The text of a rule is as it is in the file, so that we find its line.
    "/* four */\n\n.e {\n}",
    '@import url("data:text/css;a");',
  ];
  const { head, blocks } = splitCode("a.css", rules.join("\n"));
  expect([...blocks, ...head].map(({ text }) => text)).toEqual(rules);
  expect(splitCode("a.css", "/* one */").blocks).toMatchObject([
    { text: "/* one */" },
  ]);
});

test.each([
  ["a {\n  color: red;\n", 1],
  ["a {\n}\n}\n", 3],
  ["a {\n  color red;\n}\n", 2],
  ["a {\n}\n/* b", 3],
  ['a {\n  content: "b;\n}\n', 2],
])("says that %j has a syntax error", (css, line) => {
  expect(() => splitCode("a.css", css)).toThrow(
    `a.css has a syntax error in line ${line}, so nobody can tell your code from ours. Correct it first.`,
  );
});

test.each([
  ["a.css", ".a{color:red}", ".b{color:blue}"],
  ["a.ts", "const a = 1;", "const b = 2;"],
])("cuts a line of %s with two statements and comments", (path, one, two) => {
  const rest = `/* a */ ${two} /* b */ /* c */`;
  const { blocks } = splitCode(path, `${one} ${rest}\n`);
  expect(blocks.map(({ text }) => text)).toEqual([one, rest]);
});

test("the same name twice has two ids", () => {
  const { blocks } = splitCode("a.css", "a {\n}\nb {\n}\na {\n}\n");
  expect(blocks.map(({ id }) => id)).toEqual(["a", "b", "a #2"]);
});

test.each([
  ["value.text", ["value"]],
  ["{ text: value }", ["value"]],
  ["[...items]", ["items"]],
  ["\"text\" + 'text' /* text */", []],
  ["// text\nvalue", ["value"]],
  ['const accept = "image/*"; value; /* text */', ["accept", "value"]],
  ["<p text={value}>Don't use <Icon />, it's old</p>", ["value", "Icon"]],
  ["<ak.Text><text /></ak.Text>", ["ak"]],
  ["`text ${value}`.match(/text/)", ["value"]],
  ["(text: Value) => value", ["Value", "value"]],
  ["({ text, ...rest }: Value) => [text, rest, value]", ["Value", "value"]],
  ["function get() { const text = value; return text; }", ["get", "value"]],
  [
    "function get() { if (value) { let text; } return text; }",
    ["get", "value", "text"],
  ],
  ["for (const text of value) use(text);", ["value", "use"]],
  ["try {} catch (text) { use(text); }", ["use"]],
  ["type Get = (text: Value) => typeof value", ["Get", "Value", "value"]],
  ["function get() { type value = 1; return value(); }", ["get", "value"]],
  [
    "switch (value) { case 1: { let text; } default: const value = 1; }",
    ["value"],
  ],
  ["function get<T>(text: T) {}", ["get", "T"]],
  ["const get = <T>(text: T) => value", ["get", "T", "value"]],
  ["export { a, b as c };", ["a", "b"]],
  ['export { a, b as c } from "./a.ts";', []],
])("finds the names that %j uses", (code, names) => {
  expect([...getUsedNames(code)]).toEqual(names);
});

test("adds and removes the export of a declaration", () => {
  const comment = "/*\nexport const old = 1;\n*/\n";
  const overloads = `function get(value: number): string;
// The other one.
function get(value: string): string;
async function get(value: unknown) {
  return String(value);
}`;
  for (const code of [
    "const a = 1;",
    "/** The first one. */ const a = 1;",
    `${comment}const a = 1;`,
    `${comment}abstract class Box {}`,
    "type Size = 1;",
    "interface Props {}",
    "enum Size {}",
    // It looks like a tag in a `.tsx` file.
    "const get = <T>(value: T) => value;",
    overloads,
  ]) {
    const exported = addExport(code);
    expect(hasExport(code)).toBe(false);
    expect(hasExport(exported)).toBe(true);
    expect(removeExport(exported)).toBe(code);
    expect(addExport(exported)).toBe(exported);
  }
  expect(addExport(`${comment}const a = 1;`)).toBe(
    `${comment}export const a = 1;`,
  );
  expect(addExport(overloads).match(/^export (?:async )?function/gm)).toEqual([
    "export function",
    "export function",
    "export async function",
  ]);
});

test("statements that declare the same name are one block", () => {
  const { blocks } = splitCode(
    "a.ts",
    `export function get(value: number): string;
export function get(value: string): string;
export function get(value: unknown) {
  return String(value);
}
type Tone = 1;
export const Tone = 1, HUE = 2;
export { a } from "./a.ts";
export { type b } from "./a.ts";
`,
  );
  expect(blocks[1]?.names).toEqual(["Tone", "HUE"]);
  expect(
    blocks.map(({ id, exports, isType }) => ({ id, exports, isType })),
  ).toEqual([
    { id: "get", exports: ["get"], isType: false },
    { id: "Tone", exports: ["Tone", "HUE"], isType: false },
    { id: "export from ./a.ts", exports: ["a"], isType: false },
    { id: "export from ./a.ts #2", exports: ["b"], isType: false },
  ]);
});

test("leaves other exports as they are", () => {
  for (const code of [
    "export default function Box() {}",
    'export { a, type B } from "./a.ts";',
    'export * from "./a.ts";',
  ]) {
    expect(hasExport(code)).toBe(true);
    expect(removeExport(code)).toBe(code);
    expect(addExport(code)).toBe(code);
  }
  expect(addNamedExport("export default function Box() {}", "Box")).toBe(
    "export default function Box() {}\n\nexport { Box };",
  );
  // A stylesheet has none.
  expect(hasExport("/*\nexport it\n*/\n@utility box {\n}")).toBe(false);
});
