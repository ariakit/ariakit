import type { Locator, Page } from "@playwright/test";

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
