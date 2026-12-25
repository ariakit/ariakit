/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Name } from "ariakit/protocol";

/**
 * What people call a component, and the names that we have for it, the best one
 * first. A word needs a line only when no name starts like it, or when the ones
 * that do are about something else.
 */
export const namesByWord: Record<string, Name[]> = {
  accordion: ["ui/disclosure", "navigation/accordion-sections"],
  alert: ["ui/callout"],
  "alert-dialog": ["dialog/destructive-confirmation"],
  autocomplete: ["ui/combobox"],
  banner: ["ui/callout"],
  card: ["ui/frame"],
  chip: ["ui/badge", "checkbox/filter-chips"],
  collapsible: ["ui/disclosure"],
  confirm: ["dialog/destructive-confirmation"],
  "confirm-dialog": ["dialog/destructive-confirmation"],
  copy: ["copy-button", "ui/copy-button"],
  "data-grid": ["ui/table"],
  "data-table": ["ui/table"],
  details: ["ui/disclosure"],
  divider: ["ui/separator"],
  drawer: ["dialog/side-sheet"],
  dropdown: ["ui/combobox", "ui/popover"],
  field: ["text-field", "ui/input"],
  form: ["ui/input", "text-field/controls"],
  "icon-button": ["ui/button"],
  label: ["ui/input"],
  layout: ["ui/shell"],
  listbox: ["ui/combobox"],
  loader: ["ui/progress", "ui/skeleton"],
  loading: ["ui/progress", "ui/skeleton"],
  modal: ["dialog", "ui/dialog"],
  navbar: ["navigation/top-bar", "ui/nav"],
  pill: ["ui/badge"],
  popup: ["ui/popover", "ui/dialog"],
  quote: ["blockquote", "ui/blockquote"],
  range: ["ui/slider"],
  select: ["ui/combobox"],
  sheet: ["dialog/side-sheet"],
  sidebar: ["app-shell", "ui/shell", "ui/nav"],
  spinner: ["ui/progress"],
  step: ["list/horizontal-steps", "list/ordered-steps"],
  stepper: ["list/horizontal-steps", "list/ordered-steps"],
  tag: ["ui/badge"],
  "text-input": ["text-field", "ui/input"],
  textarea: ["ui/input", "text-field/auto-growing-textarea"],
  timeline: ["list/activity-timeline"],
  toggle: ["toggle-button"],
  "toggle-group": ["radio/segmented-control", "toggle-button"],
};

/** The last part of a name as one word: `ui/Alert-Dialog` is `alertdialog`. */
function getWord(name: Name) {
  const part = name.slice(name.lastIndexOf("/") + 1);
  return part.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * How many typing mistakes are between two words: a wrong, a missing, or an
 * extra letter, or two letters in the wrong order. Infinity when there are more
 * than the limit.
 */
function countMistakes(a: string, b: string, limit: number): number {
  if (a === b) return 0;
  if (!limit) return Infinity;
  let start = 0;
  while (a[start] === b[start]) {
    start++;
  }
  // The first mistake is here, so each kind of it is tried.
  const skip = (inA: number, inB: number) =>
    1 + countMistakes(a.slice(start + inA), b.slice(start + inB), limit - 1);
  const isSwapped = a[start] === b[start + 1] && a[start + 1] === b[start];
  return Math.min(
    skip(1, 0),
    skip(0, 1),
    skip(1, 1),
    isSwapped ? skip(2, 2) : Infinity,
  );
}

/** The names, and the ones for other words, that are the word with a typo. */
function getNamesWithTypo(names: Name[], word: string) {
  // Too many short words are close to each other, such as `tab` and `tag`.
  if (word.length < 4) return [];
  const namesByKey = Map.groupBy(
    names.toSorted((a, b) => a.length - b.length),
    getWord,
  );
  // As without a typo, these win over the names that have the word.
  for (const [key, targets] of Object.entries(namesByWord)) {
    namesByKey.set(getWord(key), targets);
  }
  return Array.from(namesByKey)
    .flatMap(([key, targets]) => {
      const limit = Math.min(word.length, key.length) < 8 ? 1 : 2;
      // Most words end here, and a very long one costs no time.
      if (Math.abs(key.length - word.length) > limit) return [];
      const mistakes = countMistakes(word, key, limit);
      return mistakes > limit ? [] : { mistakes, targets };
    })
    .sort((a, b) => a.mistakes - b.mistakes)
    .flatMap(({ targets }) => targets.filter((name) => names.includes(name)));
}

function getSimilarToOne(names: Name[], unknown: Name) {
  const word = getWord(unknown);
  if (!word) return [];
  const entry = Object.entries(namesByWord).find(([key]) =>
    ["", "s", "es"].some((ending) => `${getWord(key)}${ending}` === word),
  );
  // The version that the person asks for can miss some of them. The names that
  // start like the word stay wrong then, so there is no hint.
  if (entry) return entry[1].filter((name) => names.includes(name));
  const getDistance = (name: Name) =>
    Math.abs(getWord(name).length - word.length);
  const similar = names.filter((name) => {
    const other = getWord(name);
    return other.startsWith(word) || word.startsWith(other);
  });
  if (!similar.length) return getNamesWithTypo(names, word);
  // The program shows only the first ones, and `dialog` is a better one than
  // `callout/dialog`.
  return similar.sort(
    (a, b) => getDistance(a) - getDistance(b) || a.length - b.length,
  );
}

/** The names that a person can mean with the unknown ones. */
export function getSimilar(names: Name[], unknown: Name[]) {
  const similar = unknown.flatMap((name) => getSimilarToOne(names, name));
  return Array.from(new Set(similar));
}
