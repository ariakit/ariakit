import type { Locator, Page } from "@playwright/test";
import { flushFrames } from "./preview.ts";

// Helpers for tests of Ariakit UI tooltips in recipes, sandboxes, and app
// pages.

/** How long Ariakit waits before the first tooltip shows on hover. */
export const SHOW_TIMEOUT = 500;

/**
 * Hovers an anchor and waits until a tooltip would have shown after the show
 * timeout, so a test can assert that none shows.
 */
export async function hoverPastShowTimeout(page: Page, anchor: Locator) {
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  await anchor.scrollIntoViewIfNeeded();
  await anchor.hover();
  // No state tracks a tooltip that doesn't show. Cross Ariakit's show timeout,
  // then the frames that would render the tooltip.
  await page.waitForTimeout(SHOW_TIMEOUT);
  await flushFrames(page);
}
