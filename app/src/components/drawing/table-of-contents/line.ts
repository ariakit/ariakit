/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** The space that the line keeps at the end of the article. */
const END_SPACE = 4;

interface ArticleParams {
  scrollHeight: number;
  clientHeight: number;
  /** Where a click on a link puts its heading, from the top of the article. */
  base: number;
}

interface GetLineParams extends ArticleParams {
  scrollTop: number;
}

/**
 * Returns the place of the line that makes a heading current, from the top of
 * the article. `Toc` doesn't tell where it is, so this follows its rule: over
 * the last screen of the article, the line moves down to its end.
 */
export function getLine(params: GetLineParams) {
  const { scrollTop, scrollHeight, clientHeight, base } = params;
  const max = scrollHeight - clientHeight;
  const range = Math.max(1, Math.min(clientHeight - base, max));
  const progress = Math.max(0, 1 - (max - scrollTop) / range);
  return base + (clientHeight - END_SPACE - base) * progress;
}

interface GetScrollTopParams extends ArticleParams {
  /** The place of the heading, from the top of the text. */
  top: number;
}

/** Returns how far the article scrolls until a heading gets to the line. */
export function getScrollTop({ top, ...params }: GetScrollTopParams) {
  const max = params.scrollHeight - params.clientHeight;
  let start = 0;
  let end = max;
  // The line only moves down, and the heading only up, so they meet once.
  while (end - start > 0.5) {
    const scrollTop = (start + end) / 2;
    if (top - scrollTop > getLine({ ...params, scrollTop })) {
      start = scrollTop;
    } else {
      end = scrollTop;
    }
  }
  return Math.ceil(end);
}
