import { expect } from "vitest";
import type { Locator } from "vitest/browser";
import { flushFrames } from "../browser.ts";
import { getBox } from "./ariakit-ui.ts";

/**
 * How long the `$slide` variant of the `popoverPositioner` style recipe slides.
 */
const SLIDE_DURATION = 150;

/**
 * Waits for the slides that could start after a shared popup moves. A slide
 * that must not happen leaves no state to assert, so the wait crosses the
 * frames that start a transition and the slide duration.
 */
export async function waitPastSlide() {
  await flushFrames();
  await new Promise((resolve) => setTimeout(resolve, SLIDE_DURATION));
}

/** Waits for the popup to finish sliding to its anchor. */
export async function expectPopupCentered(
  popup: Locator,
  anchor: Locator,
  axis: "x" | "y",
) {
  const center = (locator: Locator) => {
    const box = getBox(locator);
    return axis === "x" ? box.x + box.width / 2 : box.y + box.height / 2;
  };
  await expect
    .poll(() => Math.abs(center(anchor) - center(popup)))
    .toBeLessThan(1);
}

/** How the element that has focus in a popup moved while the popup opened. */
interface OpeningFocusMotion {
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
export function trackOpeningFocusMotion() {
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
}

/**
 * Returns how much of its way a popup covers in the first frame of its next
 * opening or closing, from `0` to `1`. Call it before the action that opens or
 * closes the popup, and await the result after that action. It moves the
 * transition to the end of a 60 Hz frame, so a slow runner doesn't change the
 * result.
 */
export function trackFirstFrameProgress() {
  // The action, such as a locator click, can take long on a slow runner. The
  // limit stays under the timeout of a test, so that the error shows.
  const timeout = 15_000;
  return new Promise<number>((resolve, reject) => {
    const measure = () => {
      for (const popup of document.querySelectorAll("[role='dialog']")) {
        const transition = popup
          .getAnimations()
          .find(
            (animation) =>
              animation instanceof CSSTransition &&
              animation.transitionProperty === "opacity",
          );
        if (!transition) continue;
        observer.disconnect();
        clearTimeout(timeoutId);
        transition.currentTime = 0;
        const start = Number(getComputedStyle(popup).opacity);
        transition.currentTime = 1000 / 60;
        const end = Number(getComputedStyle(popup).opacity);
        resolve(Math.abs(end - start));
        return;
      }
    };
    // Runs right after the change that starts the transition. An event of the
    // transition waits for a frame, and on a busy runner, the transition can
    // end before that frame.
    const observer = new MutationObserver(measure);
    observer.observe(document, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    const timeoutId = setTimeout(() => {
      observer.disconnect();
      reject(new Error("The popup did not start to open or close"));
    }, timeout);
  });
}
