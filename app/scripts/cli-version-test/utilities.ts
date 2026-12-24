/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ts } from "ts-morph";
import { parseCode } from "../../src/lib/source-inline.ts";

/** Returns the names of the classes that a built stylesheet has. */
function getClassNames(css: string) {
  // A name has a backslash before each special character, or before a code such
  // as `\32 ` for a digit at its start.
  const names = css.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+)/gi);
  return new Set(
    Array.from(names, ([, name = ""]) =>
      name.replace(
        /\\(?:([0-9a-f]{1,6}) ?|(.))/gi,
        (_, code?: string, character = "") =>
          code ? String.fromCodePoint(Number.parseInt(code, 16)) : character,
      ),
    ),
  );
}

/** Returns the words of all strings, also of the ones with values in them. */
function getWords(path: string, code: string) {
  const words: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
      words.push(...node.text.split(/\s+/));
    }
    ts.forEachChild(node, visit);
  };
  visit(parseCode(path, code));
  return words;
}

/**
 * Finds the utilities of `@ariakit/tailwind` in our code that the built
 * stylesheet does not have. Tailwind CSS leaves an unknown one out without an
 * error.
 */
export function getUnknownUtilities(
  files: Record<string, string>,
  css: string,
) {
  const names = getClassNames(css);
  return Object.entries(files).flatMap(([path, code]) => {
    if (!/\.tsx?$/.test(path)) return [];
    const words = new Set(getWords(path, code));
    return Array.from(words)
      .filter((word) => /(?:^|:)[!-]?ak-/.test(word) && !names.has(word))
      .map((word) => `${path} has the unknown utility ${word}`);
  });
}
