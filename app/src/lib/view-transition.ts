/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// The end of the last view transition that the app tracks, while it runs. Not
// every browser with view transitions has document.activeViewTransition.
let transitionEnd: Promise<unknown> | null = null;

/**
 * Keeps the end of a view transition that the app starts, such as the motion of
 * the code sidebar, so `getViewTransitionEnd` returns it in a browser without
 * document.activeViewTransition.
 */
export function trackViewTransition(transition: ViewTransition) {
  const end = transition.finished;
  transitionEnd = end;
  void end.finally(() => {
    if (transitionEnd !== end) return;
    transitionEnd = null;
  });
}

/**
 * Returns the end of the view transition that runs. The page doesn't move under
 * the pictures of a transition, so work that would lay out the page during it
 * can wait for it.
 */
export function getViewTransitionEnd() {
  return document.activeViewTransition?.finished ?? transitionEnd ?? undefined;
}
