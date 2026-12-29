import { expect, test } from "vitest";
import { findBrokenCode, findDoubledNames } from "./check-files.ts";

const a = "ui/a.ts";
const b = "ui/b.ts";

interface CheckParams {
  before: Record<string, string>;
  after: Record<string, string>;
  ours?: Record<string, string>;
  ownExports?: Record<string, string[]>;
}

function check({ before, after, ours = {}, ownExports = {} }: CheckParams) {
  return findBrokenCode({
    before: new Map(Object.entries(before)),
    after: new Map(Object.entries(after)),
    ours,
    codePaths: new Map(
      Object.keys(after).map((path) => [path, new Set(Object.keys(before))]),
    ),
    ownExports: new Map(
      Object.entries(ownExports).map(([path, names]) => [path, new Set(names)]),
    ),
  });
}

test.each([
  ['import { a } from "./a.ts";\nconst a = 1;', ["a"]],
  ["export const a = 1;\nexport { a };", ["a"]],
  ['export { a } from "./a.ts";\nexport type { a } from "./b.ts";', ["a"]],
  ["export default 1;\nexport default function a() {}", ["default"]],
  // Each of these is fine.
  ["export type A = 1;\nexport const A = 1;", []],
  ['export * from "./a.ts";\nexport * from "./b.ts";', []],
  ["const a = 1;\nexport { a, a as b };", []],
])("finds the names that %j has twice", (text, names) => {
  expect([...findDoubledNames(a, text)]).toEqual(names);
});

test("finds an export that is gone", () => {
  const before = { [a]: "export const one = 1;\nexport default one;" };
  const ownExports = { [a]: ["one", "default"] };
  const find = (text: string) =>
    check({ before, after: { [a]: text }, ownExports });
  expect(find("export default 1;")).toBe(
    "ui/a.ts would lose its export one, which you added. Put that export into a file of your own first.",
  );
  expect(find("export const one = 1;")).toMatch(
    "ui/a.ts would lose its default export, which you added.",
  );
  expect(find('export { one, default } from "./b.ts";')).toBeUndefined();
  // Nobody can tell, but a default export never comes with the others.
  const all = 'export * from "./b.ts";';
  expect(find(`${all}\nexport default 1;`)).toBeUndefined();
  expect(find(all)).toMatch("ui/a.ts would lose its default export");
  // Also with the whole file.
  expect(find("")).toMatch("ui/a.ts would lose its export one");
});

test("finds an import of a name that no file exports", () => {
  const user = 'import type { One } from "./b.ts";\nexport type Two = One;';
  const before = { [a]: user, [b]: "export type One = 1;" };
  for (const text of ["type One = 1;", ""]) {
    expect(check({ before, after: { [a]: user, [b]: text } })).toBe(
      "ui/a.ts would import One from ui/b.ts, which would not export it. Move your code in these files to a file of your own first.",
    );
  }
  for (const text of ["type One = 1;\nexport { type One };", before[b]]) {
    expect(
      check({ before, after: { [a]: user, [b]: text ?? "" } }),
    ).toBeUndefined();
  }
  // Nobody knows what a file with a syntax error exports.
  const open = { ...before, [b]: "export type One = {" };
  expect(check({ before, after: open })).toBeUndefined();
  // It does not work before the change either.
  const broken = { ...before, [b]: "type One = 1;" };
  expect(check({ before: broken, after: broken })).toBeUndefined();
});

test.each([
  'import * as all from "./b.ts";',
  'import "./b";',
  'export * from "./b";',
  'const load = () => import("./b.ts");',
  "const load = () => import(`./b`);",
  'const all = require("./b");',
  'import text from "./b.ts?raw";',
  'type All = typeof import("./b");',
])("finds a file that is gone, but that %j needs", (text) => {
  const before = { [a]: text, [b]: "export const one = 1;" };
  expect(check({ before, after: { [a]: text, [b]: "" } })).toBe(
    "ui/a.ts would import ui/b.ts, which would not be there any more. Move your code in these files to a file of your own first.",
  );
  // The import does not work before the change either.
  const broken = { ...before, [b]: "" };
  expect(check({ before: broken, after: broken })).toBeUndefined();
  // These need no file.
  const others = [
    `// ${text}`,
    'const link = <a href="./b" />;',
    "const load = (name: string) => import(`./b${name}`);",
  ];
  for (const other of others) {
    const after = { "ui/a.tsx": other, [b]: "" };
    expect(check({ before, after })).toBeUndefined();
  }
});

test("finds a name that nothing declares", () => {
  const before = { [a]: "const one = 1;\nexport const two = one;" };
  const find = (text: string, ours?: string) =>
    check({ before, after: { [a]: text }, ours: { [a]: ours ?? "" } });
  expect(find("export const two = one;")).toBe(
    "ui/a.ts would use one, which it would not have any more. Move your code in this file to a file of your own first.",
  );
  expect(
    find('import { one } from "react";\nexport const two = one;'),
  ).toBeUndefined();
  // Our new code uses a name of its own.
  const ours = "const three = 3;\nexport const two = three;";
  expect(find("export const two = three;", ours)).toMatch(
    "ui/a.ts would use three,",
  );
  // No code declares it, or only for the inside of a function.
  expect(find("export const two = window.name;")).toBeUndefined();
  expect(
    find(
      "export const two = three;",
      "export const two = () => {\n  const three = 3;\n};",
    ),
  ).toBeUndefined();
  // It works without a declaration, such as in a script of a page.
  expect(
    find("export const four = one;", "export const five = one;"),
  ).toBeUndefined();
});
