/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import {
  readCode,
  removeClientLine,
  replaceImports,
} from "./cli-version-code.ts";

const code = `import type { A } from "./a.ts";
import * as b from "b";
import "./c.ts";
export { d as e, type F } from "./d.ts";
export * as g from "./g.ts";
export const h = 1, { i, j: [k] } = b;
export function l(): void;
export function l() {}
export default function m() {}
export type N = typeof import("./n.ts");
export interface O {}
const shown = \`import { p } from "./p.ts";\`;
void import("./q.ts");
`;

test("reads all forms of imports and exports", () => {
  const { imports, exports, callsHook } = readCode("file.ts", code);
  const types = imports.filter(({ isType }) => isType);
  expect(types.map(({ path }) => path)).toEqual(["./a.ts", "./n.ts"]);
  expect(imports.map(({ path }) => path)).toEqual([
    "./a.ts",
    "b",
    "./c.ts",
    "./d.ts",
    "./g.ts",
    "./n.ts",
    "./q.ts",
  ]);
  expect(exports.join(" ")).toBe("e F g h i k l default N O");
  expect(callsHook).toBe(false);
});

test("writes other paths into the imports only", () => {
  const result = replaceImports("file.ts", code, (path) =>
    path.replace("./", "../long/folder/"),
  );
  expect(result).toBe(
    code.replaceAll('"./', '"../long/folder/').replace(
      // The code that the file shows stays the same.
      '"../long/folder/p.ts"',
      '"./p.ts"',
    ),
  );
});

test.each([
  ["useState(1);", true],
  ["React.useId();", true],
  ["use(promise);", true],
  ["createContext(null);", true],
  ["user(1); reuse();", false],
  ["const text = `useState(1)`;", false],
])("%s calls a hook: %s", (code, expected) => {
  expect(readCode("file.ts", code).callsHook).toBe(expected);
});

test.each([
  ['"use client";\n\nimport "a";\n', 'import "a";\n'],
  ["// A comment.\n'use client';\nfoo();\n", "// A comment.\nfoo();\n"],
  ['"use strict";\n"use client";\nfoo();\n', '"use strict";\nfoo();\n'],
  ['foo("use client");\n', 'foo("use client");\n'],
])("takes the line for the client out of %j", (code, expected) => {
  expect(removeClientLine("file.tsx", code)).toBe(expected);
});

test.each([
  ['export * from "./a.ts";', "file.ts has an export without names"],
  ["void import(path);", "file.ts has an import without a fixed path"],
])("refuses %s", (code, message) => {
  expect(() => readCode("file.ts", code)).toThrow(message);
});
