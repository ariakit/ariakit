/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Manifest, Name } from "ariakit/protocol";

type Items = Manifest["items"];

/** The last part of a name as one word: `ui/Alert-Dialog` is `alertdialog`. */
function getWord(name: Name) {
  const part = name.slice(name.lastIndexOf("/") + 1);
  return part.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** The best kind of name for a word that is no name has the lowest number. */
function getKind(name: Name) {
  // The first example of a recipe explains the parts of its other ones.
  if (!name.includes("/")) return 0;
  return name.startsWith("ui/") ? 1 : 2;
}

/**
 * The names for each keyword of the items, the best one first: by their kind,
 * and then by the place of the word in the keywords of the item.
 */
function getNamesByWord(items: Items) {
  const entries = Object.entries(items).flatMap(([name, { keywords = [] }]) =>
    keywords.map((keyword, place) => ({ name, word: getWord(keyword), place })),
  );
  entries.sort(
    (a, b) => getKind(a.name) - getKind(b.name) || a.place - b.place,
  );
  const namesByWord = new Map<string, Name[]>();
  for (const { word, name } of entries) {
    namesByWord.set(word, [...(namesByWord.get(word) ?? []), name]);
  }
  return namesByWord;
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
function getNamesWithTypo(
  names: Name[],
  word: string,
  namesByWord: Map<string, Name[]>,
) {
  // Too many short words are close to each other, such as `tab` and `tag`.
  if (word.length < 4) return [];
  const namesByKey = Map.groupBy(
    names.toSorted((a, b) => a.length - b.length),
    getWord,
  );
  // As without a typo, these win over the names that have the word.
  for (const [key, targets] of namesByWord) {
    namesByKey.set(key, targets);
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

function getSimilarToOne(
  names: Name[],
  unknown: Name,
  namesByWord: Map<string, Name[]>,
) {
  const word = getWord(unknown);
  if (!word) return [];
  const entry = Array.from(namesByWord).find(([key]) =>
    ["", "s", "es"].some((ending) => `${key}${ending}` === word),
  );
  // The names can be the groups, which miss most of them. The ones that start
  // like the word stay wrong then, so there is no hint.
  if (entry) return entry[1].filter((name) => names.includes(name));
  const getDistance = (name: Name) =>
    Math.abs(getWord(name).length - word.length);
  const similar = names.filter((name) => {
    const other = getWord(name);
    return other.startsWith(word) || word.startsWith(other);
  });
  if (!similar.length) return getNamesWithTypo(names, word, namesByWord);
  // The program shows only the first ones, and `dialog` is a better one than
  // `callout/dialog`.
  return similar.sort(
    (a, b) => getDistance(a) - getDistance(b) || a.length - b.length,
  );
}

/**
 * The names that a person can mean with the unknown ones. The names are the
 * ones of the items, or of their groups.
 */
export function getSimilar(names: Name[], unknown: Name[], items: Items) {
  const namesByWord = getNamesByWord(items);
  const similar = unknown.flatMap((name) =>
    getSimilarToOne(names, name, namesByWord),
  );
  return Array.from(new Set(similar));
}
