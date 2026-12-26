/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// The parts that glide. The part of the end ruler changes its rows while the
// page scrolls, and a glide would leave it behind them.
const PART_SELECTOR =
  ":is([data-app-ruler-part='top'], [data-app-ruler-part='start'])";

const GLIDE_DURATION = 200;
const GLIDE_EASE = "cubic-bezier(0.2, 0, 0, 1)";

interface RulerPart {
  part: HTMLElement;
  rect: DOMRect;
}

/** Returns each part that shows and its box, by the ruler that it's on. */
function getParts() {
  const parts = new Map<string, RulerPart>();
  for (const part of document.querySelectorAll<HTMLElement>(PART_SELECTOR)) {
    const ruler = part.dataset.appRulerPart;
    if (!ruler) continue;
    if (!part.checkVisibility({ visibilityProperty: true })) continue;
    const rect = part.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    parts.set(ruler, { part, rect });
  }
  return parts;
}

/**
 * Puts the parts at their links again. The navigation can scroll to the link of
 * the page in this frame, and an anchored element follows a scroll only in the
 * next frame, unless it gets a new box.
 */
function resetPartPlaces() {
  const parts = document.querySelectorAll<HTMLElement>(PART_SELECTOR);
  for (const part of parts) {
    part.style.display = "none";
  }
  // Reading a box applies the styles, which removes the old boxes.
  document.documentElement.getBoundingClientRect();
  for (const part of parts) {
    part.style.removeProperty("display");
  }
}

/**
 * Glides the active parts of the top and the start rulers from the links of the
 * last page to the links of the next one. CSS anchors place the parts, so each
 * glide only moves a part from its old place, and no part falls behind its link
 * when a sidebar scrolls, as with a CSS transition of the anchored position.
 * See rulers.css. Call it once, since it follows every page that the client
 * router shows.
 */
export function setupRulerGlide() {
  document.addEventListener("astro:before-swap", () => {
    const { matches } = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (matches) return;
    const lastParts = getParts();
    if (!lastParts.size) return;
    const glide = () => {
      resetPartPlaces();
      const animations: Animation[] = [];
      for (const [ruler, { part, rect }] of getParts()) {
        const lastRect = lastParts.get(ruler)?.rect;
        if (!lastRect) continue;
        const x = lastRect.left - rect.left;
        const y = lastRect.top - rect.top;
        const scaleX = lastRect.width / rect.width;
        const scaleY = lastRect.height / rect.height;
        if (!x && !y && scaleX === 1 && scaleY === 1) continue;
        const animation = part.animate(
          {
            transformOrigin: ["0 0", "0 0"],
            translate: [`${x}px ${y}px`, "0px 0px"],
            scale: [`${scaleX} ${scaleY}`, "1 1"],
          },
          { duration: GLIDE_DURATION, easing: GLIDE_EASE },
        );
        // The part waits at its old place. See the frames below.
        animation.pause();
        animations.push(animation);
      }
      if (!animations.length) return;
      // The scroll event of the new page comes before this frame, so the next
      // one is a scroll of the person, which ends the glide.
      const controller = new AbortController();
      const finish = () => {
        controller.abort();
        for (const animation of animations) {
          animation.finish();
        }
      };
      document.addEventListener("scroll", finish, {
        capture: true,
        passive: true,
        signal: controller.signal,
      });
      const finished = animations.map((animation) => animation.finished);
      void Promise.all(finished).then(() => controller.abort());
      // The first frame of a page can take longer than the glide, so the parts
      // move only after it.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (controller.signal.aborted) return;
          for (const animation of animations) {
            animation.play();
          }
        });
      });
    };
    document.addEventListener(
      "astro:after-swap",
      // The navigation islands render the new current links right after the
      // swap, before the next frame.
      () => requestAnimationFrame(glide),
      { once: true },
    );
  });
}
