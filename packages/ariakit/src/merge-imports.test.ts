import { expect, test } from "vitest";
import { getImportedNames, mergeHead } from "./merge-imports.ts";
import { splitCode } from "./split-code.ts";

function getHead(...lines: string[]) {
  return splitCode("button.tsx", `${lines.join("\n")}\n`).head;
}

test("reads the names of all kinds of imports", () => {
  const head = getHead(
    'import React, { useId as useName, type Ref } from "react";',
    'import type { VariantProps } from "clava";',
    'import * as ak from "@ariakit/react";',
    'import "./button.css";',
  );
  const names = getImportedNames(head).map(({ from, imported, local, type }) =>
    [from, imported, local, type].join(" "),
  );
  expect(names).toEqual([
    "react default React false",
    "react useId useName false",
    "react Ref Ref true",
    "clava VariantProps VariantProps true",
    "@ariakit/react * ak false",
  ]);
});

test("keeps the imports of the person that the code needs", () => {
  const base = getHead(
    'import { cv } from "clava";',
    'import { useId } from "react";',
  );
  const mine = getHead(
    "import { cv } from 'clava'",
    "import { useId, useState } from 'react'",
    "import { track } from '../track'",
    "import { unused } from '../unused'",
    "import '../polyfill'",
  );
  const next = getHead(
    'import { cv } from "clava";',
    'import { control } from "./control.ts";',
  );
  const head = mergeHead({
    base,
    mine,
    next,
    body: "const button = cv({ extend: [control] });\nuseState();",
    mineBody: "const button = cv({});\nuseState();\ntrack(useId());",
  });
  // `track` went away with its code, and nothing ever used `unused`.
  expect(head).toBe(`import { cv } from 'clava'
import { control } from "./control.ts";
import { useState } from "react";
import { unused } from '../unused'
import '../polyfill'`);
});

test("keeps the comment and the attributes of an import", () => {
  const mine = getHead(
    "// eslint-disable-next-line import/order",
    'import { a, b } from "./data.json" with { type: "json" };',
  );
  const next = getHead('import { a } from "./data.json";');
  const head = mergeHead({ base: next, mine, next, body: "a();" });
  expect(head).toBe(`// eslint-disable-next-line import/order
import { a, b } from "./data.json" with { type: "json" };`);
  const other = mergeHead({ base: mine, mine, next, body: "a();" });
  expect(other).toBe(`// eslint-disable-next-line import/order
import { a } from "./data.json" with { type: "json" };`);
});

test("keeps a comment at the top without the import below it", () => {
  const comment = "// @ts-nocheck: we do not check our own files";
  const base = getHead('import { cv } from "clava";', 'import { a } from "a";');
  const mine = getHead(
    comment,
    'import { cv } from "clava";',
    'import { a } from "a";',
  );
  const next = getHead('import { a } from "a";');
  const merge = (body: string, mineHead = mine) =>
    mergeHead({ base, mine: mineHead, next, body, mineBody: "cv(a, b);" });
  expect(merge("a();")).toBe(`${comment}\nimport { a } from "a";`);
  expect(merge("1;")).toBe(comment);
  // It is there only once.
  expect(merge("cv(a);")).toBe(
    `${comment}\nimport { cv } from "clava";\nimport { a } from "a";`,
  );
  expect(merge("a();", base)).toBe('import { a } from "a";');
  // Also above an import of their own, or below a directive.
  const own = 'import { b } from "../b";';
  const client = '"use client";';
  const imports = 'import { a } from "a";';
  expect(merge("a(b);", getHead(comment, own, imports))).toBe(
    `${comment}\n${own}\n${imports}`,
  );
  expect(merge("a();", getHead(client, comment, own, imports))).toBe(
    `${client}\n\n${comment}\n${imports}`,
  );
  // An import without names is there once too, also next to one with names.
  const font = 'import "../font.css";';
  expect(merge("a();", getHead(comment, font, imports))).toBe(
    `${comment}\n${imports}\n${font}`,
  );
  const effect = 'import "../b";';
  expect(merge("a(b);", getHead(comment, own, effect, imports))).toBe(
    `${comment}\n${own}\n${imports}\n${effect}`,
  );
  // This one is about its import.
  const nextLine = "// @ts-expect-error: no types";
  const body = "a(b);";
  expect(merge(body, getHead(nextLine, own, imports))).toBe(
    `${imports}\n${nextLine}\n${own}`,
  );
});

test("a value of the person is no import of a type", () => {
  const type = getHead('import type { frame } from "./frame.tsx";');
  const value = getHead('import { frame } from "./frame.tsx";');
  const body = "type A = typeof frame;\nframe.jsx();";
  const needed = [
    { from: "./frame.tsx", imported: "frame", local: "frame", type: false },
  ];
  const expected = 'import { frame } from "./frame.tsx";';
  // The person wrote the import, or their code had the name in its own file.
  const params = { base: type, next: type, body };
  expect(mergeHead({ ...params, mine: value })).toBe(expected);
  expect(mergeHead({ ...params, mine: type, needed })).toBe(expected);
  expect(mergeHead({ ...params, mine: type })).toBe(
    'import type { frame } from "./frame.tsx";',
  );
});

test("keeps each name of a default import", () => {
  const mine = getHead('import foo from "clava";', 'import bar from "clava";');
  const next = getHead('import { cv } from "clava";');
  const body = "cv(foo, bar);";
  expect(mergeHead({ base: [], mine, next, body })).toBe(
    'import foo, { cv, default as bar } from "clava";',
  );
});

test("keeps a name with a comment in the list", () => {
  const mine = getHead(
    "import {",
    "  cv,",
    "  cx,",
    "  // For the label.",
    "  mergeClasses,",
    '} from "clava";',
  );
  const next = getHead('import { cv } from "clava";');
  const base = getHead('import { cv, cx } from "clava";');
  const body = "cv(mergeClasses());";
  expect(mergeHead({ base, mine, next, body })).toBe(
    'import { cv, mergeClasses } from "clava";',
  );
});

test("adds what the code needs from other files", () => {
  const next = getHead('import { cv } from "clava";');
  const needed = [
    { from: "./button.tsx", imported: "BASE", local: "BASE", type: false },
    { from: "./button.tsx", imported: "Kind", local: "Kind", type: true },
  ];
  expect(
    mergeHead({
      base: [],
      mine: [],
      next,
      body: "const a: Kind = cv(BASE);",
      needed,
    }),
  ).toBe(`import { cv } from "clava";
import { BASE } from "./button.tsx";
import type { Kind } from "./button.tsx";`);
});

test("leaves out a line that the person deleted", () => {
  const start = ['"use client";', 'import "./button.css";'];
  const line = 'import { cv } from "clava";';
  const merge = (...mine: string[]) =>
    mergeHead({
      base: getHead(...start, line),
      mine: getHead(...mine, line),
      next: getHead(...start, line),
      body: "cv({});",
    });
  const [directive, effect] = start;
  expect(merge(...start)).toBe(`${directive}\n\n${line}\n${effect}`);
  expect(merge()).toBe(line);
});
