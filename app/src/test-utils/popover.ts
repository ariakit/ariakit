import type { Locator, Page } from "@playwright/test";
import { flushFrames } from "./preview.ts";

// Helpers for tests of Ariakit UI popovers and the popups built on them, such
// as dialogs and the tooltips and hovercards that several anchors share, in
// recipes, sandboxes, and app pages.

/**
 * How long the `$slide` variant of the `popoverPositioner` style recipe slides.
 */
export const SLIDE_DURATION = 150;

/**
 * Waits for the slides that could start after a shared popup moves. A slide
 * that must not happen leaves no state to assert, so the wait crosses the
 * frames that start a transition and the slide duration.
 */
export async function waitPastSlide(page: Page) {
  await flushFrames(page);
  await page.waitForTimeout(SLIDE_DURATION);
}

/** How the element that has focus in a popup moved while the popup opened. */
export interface OpeningFocusMotion {
  /**
   * Whether a frame sampled the popup before it was opaque, which shows that
   * the opening ran and that the samples cover it. A busy runner can draw no
   * frame while the popup fades in, so a test opens it again until one does.
   */
  faded: boolean;
  /**
   * The largest distance, in CSS pixels, between an edge of the focused element
   * and the same edge at rest, from the first frame in which the popup is fully
   * opaque.
   */
  driftAfterOpaque: number;
}

/**
 * Samples, on every frame, the element that has focus in a popup, until the
 * popup is opaque and its transitions end. Call it before the action that opens
 * the popup, and await the result after that action. A focus ring is where a
 * user sees a moving popup most, because it is a sharp line.
 */
export function trackOpeningFocusMotion(page: Page) {
  return page.evaluate(() => {
    interface Sample {
      opacity: number;
      rect: DOMRect;
    }
    // Long enough for any opening, which the theme keeps under a second. It
    // starts when focus enters the popup, because the action that opens the
    // popup, such as a locator click, can take longer on a slow runner. That
    // action gets its own limit, under the timeout of a test.
    const timeout = 3000;
    const focusTimeout = 15_000;
    const called = performance.now();
    let start: number | undefined;
    const samples: Sample[] = [];
    return new Promise<OpeningFocusMotion>((resolve, reject) => {
      const getMotion = (rest: DOMRect): OpeningFocusMotion => {
        const opaqueIndex = samples.findIndex(({ opacity }) => opacity === 1);
        let driftAfterOpaque = 0;
        for (const { rect } of samples.slice(opaqueIndex)) {
          driftAfterOpaque = Math.max(
            driftAfterOpaque,
            Math.abs(rect.left - rest.left),
            Math.abs(rect.top - rest.top),
            Math.abs(rect.right - rest.right),
            Math.abs(rect.bottom - rest.bottom),
          );
        }
        const faded = samples.some(({ opacity }) => opacity < 1);
        return { faded, driftAfterOpaque };
      };
      const sample = () => {
        const now = performance.now();
        if (start == null && now - called > focusTimeout) {
          reject(new Error("The popup did not open with focus inside it"));
          return;
        }
        if (start != null && now - start > timeout) {
          reject(new Error("The popup did not finish opening"));
          return;
        }
        const active = document.activeElement;
        const popup = active?.closest("[role='dialog']");
        if (active && popup && popup !== active) {
          start ??= now;
          const opacity = Number(getComputedStyle(popup).opacity);
          const rect = active.getBoundingClientRect();
          samples.push({ opacity, rect });
          if (opacity === 1 && !popup.getAnimations().length) {
            resolve(getMotion(rect));
            return;
          }
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  });
}

/** Captures of a popup right before and after its opening transitions end. */
export interface OpeningEndCaptures {
  beforeEnd: Buffer;
  afterEnd: Buffer;
}

/**
 * Runs `open`, holds the transitions of the popup that receives focus right
 * before they end, captures `element`, and captures it again after they end.
 * Every other animation of the page, such as the fade of a backdrop, ends
 * before the first capture. The popup then has its final size and opacity in
 * both captures, so they differ only when the browser draws it elsewhere after
 * its transitions. Pass an element inside the popup, away from its edges: a
 * popup at a fraction of a pixel shows the page behind its edges, which can
 * still change, such as the hover state of the button that opened it.
 */
export async function captureOpeningEnd(
  page: Page,
  element: Locator,
  open: () => Promise<void>,
): Promise<OpeningEndCaptures> {
  // Holds them in the first frame that has them, as a 150ms opening can end
  // before a later call from the test reaches the page.
  const held = page.evaluate(() => {
    // Long enough for any popup to open, which takes a few frames.
    const timeout = 3000;
    const start = performance.now();
    return new Promise<void>((resolve, reject) => {
      const hold = () => {
        const popupElement = document.activeElement?.closest("[role='dialog']");
        const animations = popupElement?.getAnimations() ?? [];
        if (animations.length) {
          for (const animation of animations) {
            const end = Number(animation.effect?.getComputedTiming().endTime);
            animation.pause();
            // The ease-out curve of a popup ends flat, so 0.01ms before the end
            // its opacity and scale already compute to 1. At 1ms, a scale of
            // 0.999999 draws the popup differently in Firefox and Safari.
            animation.currentTime = end - 0.01;
          }
          resolve();
          return;
        }
        if (performance.now() - start > timeout) {
          reject(new Error("No popup with focus inside it started to open"));
          return;
        }
        requestAnimationFrame(hold);
      };
      requestAnimationFrame(hold);
    });
  });
  await open();
  await held;
  await element.evaluate((node) => {
    const popup = node.closest("[role='dialog']");
    for (const animation of node.ownerDocument.getAnimations()) {
      const { effect } = animation;
      if (effect instanceof KeyframeEffect && effect.target === popup) continue;
      // An animation without an end, such as a spinner, can't finish.
      if (effect?.getComputedTiming().endTime === Infinity) continue;
      animation.finish();
    }
  });
  const beforeEnd = await element.screenshot();
  await element.evaluate((node) => {
    const popup = node.closest("[role='dialog']");
    for (const animation of popup?.getAnimations() ?? []) {
      animation.finish();
    }
  });
  const afterEnd = await element.screenshot();
  return { beforeEnd, afterEnd };
}
