/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** Joins words as in a sentence, such as "Left, Right, and Tab". */
export function formatList(words: string[]) {
  return new Intl.ListFormat("en", { type: "conjunction" }).format(words);
}
