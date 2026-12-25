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

const names = [
  "callout/dialog",
  "checkbox/select-all",
  "dialog",
  "dialog/side-sheet",
  "ui/button",
  "ui/combobox",
  "ui/dialog",
  "ui/hovercard",
  "table",
  "tabs",
];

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
  // This version has none of the names for the word.
  ["accordion", []],
  ["constructor", []],
  ["toaster", []],
  ["ダイアログ", []],
  ["ui/", []],
])("%s is similar to %j", (unknown, similar) => {
  expect(getSimilar(names, [unknown])).toEqual(similar);
});

test("a word without its names has no wrong hint", () => {
  // The groups of the examples.
  expect(getSimilar(["checkbox", "list"], ["listbox"])).toEqual([]);
});

test("the names with the fewest typos come first", () => {
  const closeNames = ["ui/closable", "dialog/closeable"];
  expect(getSimilar(closeNames, ["closeabe"])).toEqual([
    "dialog/closeable",
    "ui/closable",
  ]);
});

test("a word with a typo leads to the same names as the word", () => {
  const toggleNames = ["tooltip/toggle", "toggle-button"];
  expect(getSimilar(toggleNames, ["toggle"])).toEqual(["toggle-button"]);
  expect(getSimilar(toggleNames, ["togle"])).toEqual(["toggle-button"]);
});

test("a name that is similar to two unknown ones comes once", () => {
  expect(getSimilar(names, ["drawer", "modal", "dialogs"])).toEqual([
    "dialog/side-sheet",
    "dialog",
    "ui/dialog",
    "callout/dialog",
  ]);
});
