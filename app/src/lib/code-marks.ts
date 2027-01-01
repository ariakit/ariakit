/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type {
  HighlightOptions,
  HighlightWord,
} from "@ariakit/ui/utils/highlight.server";

/** Returns a line without its indentation and the punctuation at its end. */
function getLineContent(line: string) {
  return line.trim().replace(/[,;]$/, "");
}

/**
 * Returns the options of `highlight`, where a text that is a complete line,
 * such as a prop on its own line, marks the line in place of the text. A page
 * can then name the code that it is about, without counting lines.
 * @example
 * // The second line of the code is `  modal={false}`.
 * getCodeMarks(code, { words: ["modal={false}"] });
 * // { lines: [2], words: [] }
 */
export function getCodeMarks(
  code: string,
  { lines = [], words = [] }: HighlightOptions,
) {
  const codeLines = code.split("\n");
  const markedLines = new Set(lines);
  const markedWords: HighlightWord[] = [];
  for (const word of words) {
    const [text, ...occurrences] = typeof word === "string" ? [word] : word;
    if (!text) continue;
    const textOccurrences: number[] = [];
    let index = code.indexOf(text);
    // Counts the occurrences as `highlight` does, across the whole code.
    for (let occurrence = 0; index !== -1; occurrence++) {
      if (!occurrences.length || occurrences.includes(occurrence)) {
        const lineNumber = code.slice(0, index).split("\n").length;
        const line = codeLines[lineNumber - 1] ?? "";
        if (getLineContent(line) === getLineContent(text)) {
          markedLines.add(lineNumber);
        } else {
          textOccurrences.push(occurrence);
        }
      }
      index = code.indexOf(text, index + 1);
    }
    if (textOccurrences.length) {
      markedWords.push([text, ...textOccurrences]);
    }
  }
  return { lines: [...markedLines], words: markedWords };
}
