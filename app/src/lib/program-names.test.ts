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
import { getSimilar } from "./program-names.ts";

/** The items of a version, from the keywords of each name. */
function getItems(
  keywords: Record<string, string[]>,
): Parameters<typeof getSimilar>[2] {
  return Object.fromEntries(
    Object.entries(keywords).map(([name, keywords]) => [
      name,
      {
        type: name.startsWith("ui/") ? "component" : "example",
        title: name,
        group: "",
        use: "Use it.",
        keywords,
        entry: "examples/a.tsx",
        own: [],
        files: [],
      },
    ]),
  );
}

const items = getItems({
  "callout/dialog": [],
  "checkbox/select-all": [],
  dialog: ["modal"],
  "dialog/side-sheet": ["drawer"],
  "ui/button": [],
  "ui/combobox": ["dropdown", "select", "listbox"],
  "ui/dialog": ["modal"],
  "ui/hovercard": [],
  table: [],
  tabs: [],
});
const names = Object.keys(items);

test.each([
  // The names that start like it, or the reverse, with the closest one first.
  ["dialogs", ["dialog", "ui/dialog", "callout/dialog"]],
  ["comb", ["ui/combobox"]],
  ["tab", ["tabs", "table"]],
  // Another way to write a name.
  ["Dialog", ["dialog", "ui/dialog", "callout/dialog"]],
  ["ui/Button", ["ui/button"]],
  ["hover-card", ["ui/hovercard"]],
  ["Combo Box", ["ui/combobox"]],
  // Another word for it, also when a name starts like the word.
  ["modal", ["dialog", "ui/dialog"]],
  ["ui/Modal", ["dialog", "ui/dialog"]],
  ["modals", ["dialog", "ui/dialog"]],
  ["listboxes", ["ui/combobox"]],
  ["select", ["ui/combobox"]],
  // A missing, an extra, and a wrong letter, and two in the wrong order.
  ["dialg", ["dialog", "ui/dialog", "callout/dialog"]],
  ["ui/buton", ["ui/button"]],
  ["buttton", ["ui/button"]],
  ["tabel", ["table"]],
  ["bitton", ["ui/button"]],
  // The same in another word for it.
  ["modla", ["dialog", "ui/dialog"]],
  ["tbas", ["tabs"]],
  // Two mistakes only in a long word.
  ["cmbobxo", []],
  ["comboxbo", ["ui/combobox"]],
  ["hovrecrad", ["ui/hovercard"]],
  ["hvrecrad", []],
  ["dailgo", []],
  // `listbox` is not a long word.
  ["lightbox", []],
  // Too short for a guess.
  ["tbs", []],
  // No name has the word.
  ["accordion", []],
  ["constructor", []],
  ["toaster", []],
  ["ダイアログ", []],
  ["ui/", []],
])("%s is similar to %j", (unknown, similar) => {
  expect(getSimilar(names, [unknown], items)).toEqual(similar);
});

test("a word without its names has no wrong hint", () => {
  // The groups of the examples.
  expect(getSimilar(["checkbox", "list"], ["listbox"], items)).toEqual([]);
});

test("the names with the fewest typos come first", () => {
  const closeNames = ["ui/closable", "dialog/closeable"];
  expect(getSimilar(closeNames, ["closeabe"], {})).toEqual([
    "dialog/closeable",
    "ui/closable",
  ]);
});

test("a word with a typo leads to the same names as the word", () => {
  const items = getItems({ "tooltip/toggle": [], "toggle-button": ["toggle"] });
  const names = Object.keys(items);
  expect(getSimilar(names, ["toggle"], items)).toEqual(["toggle-button"]);
  expect(getSimilar(names, ["togle"], items)).toEqual(["toggle-button"]);
});

test("the best names for a word come first", () => {
  const items = getItems({
    "a/nested": ["card"],
    "ui/a": ["box", "card"],
    "ui/b": ["card", "box"],
    recipe: ["box", "panel", "card"],
  });
  const names = Object.keys(items);
  // A recipe, then the components, then the other examples.
  expect(getSimilar(names, ["card"], items)).toEqual([
    "recipe",
    "ui/b",
    "ui/a",
    "a/nested",
  ]);
  expect(getSimilar(names, ["box"], items)).toEqual(["recipe", "ui/a", "ui/b"]);
});

test("a keyword can have more than one word", () => {
  const items = getItems({ "dialog/confirm": ["alert-dialog"] });
  const names = Object.keys(items);
  expect(getSimilar(names, ["AlertDialog"], items)).toEqual(["dialog/confirm"]);
});

test("a name that is similar to two unknown ones comes once", () => {
  expect(getSimilar(names, ["drawer", "modal", "dialogs"], items)).toEqual([
    "dialog/side-sheet",
    "dialog",
    "ui/dialog",
    "callout/dialog",
  ]);
});
