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

/** The names that are the word with a typo. */
function getNamesWithTypo(names: Name[], word: string) {
  // Too many short words are close to each other, such as `tab` and `tag`.
  if (word.length < 4) return [];
  const namesByKey = Map.groupBy(
    names.toSorted((a, b) => a.length - b.length),
    getWord,
  );
  return Array.from(namesByKey)
    .flatMap(([key, targets]) => {
      const limit = Math.min(word.length, key.length) < 8 ? 1 : 2;
      // Most words end here, and a very long one costs no time.
      if (Math.abs(key.length - word.length) > limit) return [];
      const mistakes = countMistakes(word, key, limit);
      return mistakes > limit ? [] : { mistakes, targets };
    })
    .sort((a, b) => a.mistakes - b.mistakes)
    .flatMap(({ targets }) => targets);
}

function getSimilarToOne(names: Name[], unknown: Name) {
  const word = getWord(unknown);
  if (!word) return [];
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

/**
 * The names that a person can mean with the unknown ones: the ones that start
 * alike, or else the ones with a typo. It knows no words that mean the same,
 * such as `modal` for `dialog`. The program says how to list all names.
 */
export function getSimilar(names: Name[], unknown: Name[]) {
  const similar = unknown.flatMap((name) => getSimilarToOne(names, name));
  return Array.from(new Set(similar));
}
