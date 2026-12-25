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
  ["select", ["checkbox/select-all"]],
  // Another way to write a name.
  ["Dialog", ["dialog", "ui/dialog", "callout/dialog"]],
  ["ui/Button", ["ui/button"]],
  ["hover-card", ["ui/hovercard"]],
  ["Combo Box", ["ui/combobox"]],
  // A missing, an extra, and a wrong letter, and two in the wrong order.
  ["dialg", ["dialog", "ui/dialog", "callout/dialog"]],
  ["ui/buton", ["ui/button"]],
  ["buttton", ["ui/button"]],
  ["tabel", ["table"]],
  ["bitton", ["ui/button"]],
  ["tbas", ["tabs"]],
  // Two mistakes only in a long word.
  ["cmbobxo", []],
  ["comboxbo", ["ui/combobox"]],
  ["hovrecrad", ["ui/hovercard"]],
  ["hvrecrad", []],
  ["dailgo", []],
  // Too short for a guess.
  ["tbs", []],
  // Another word for a dialog. The list of all names helps there.
  ["modal", []],
  // No name has the word.
  ["accordion", []],
  ["constructor", []],
  ["toaster", []],
  ["ダイアログ", []],
  ["ui/", []],
])("%s is similar to %j", (unknown, similar) => {
  expect(getSimilar(names, [unknown])).toEqual(similar);
});

test("the names with the fewest typos come first", () => {
  const closeNames = ["ui/closable", "dialog/closeable"];
  expect(getSimilar(closeNames, ["closeabe"])).toEqual([
    "dialog/closeable",
    "ui/closable",
  ]);
});

test("a name that is similar to two unknown ones comes once", () => {
  expect(getSimilar(names, ["dialg", "table", "dialogs"])).toEqual([
    "dialog",
    "ui/dialog",
    "callout/dialog",
    "table",
  ]);
});
