/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * Whether nothing covers the middle of an element, so a person can press it.
 */
export function isUncovered(locator: Locator) {
  return locator.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const target = document.elementFromPoint(
      left + width / 2,
      top + height / 2,
    );
    return element.contains(target);
  });
}

/**
 * Shows the whole table of contents of a page with examples. The gallery is
 * over it until a person points at the lines at the end of the gallery. In a
 * narrow window, it's past the edge of the screen until then.
 */
export async function openContents(page: Page) {
  const contents = page.getByRole("navigation", { name: "On this page" });
  // The gallery uncovers the list from its end, so the first link is the last
  // one that shows.
  const link = contents.getByRole("link").first();
  if (await isUncovered(link)) return;
  // Once the gallery uncovers a part of the list, that part opens the rest too,
  // and the lines can be gone with the end of the gallery.
  const last = contents.getByRole("link").last();
  const lines = page.locator("[data-app-toc-rail]").filter({ visible: true });
  const box = await ((await isUncovered(last)) ? last : lines).boundingBox();
  if (!box) throw new Error("The page has no lines for its contents");
  // The list takes the pointer as soon as it shows, so `hover` would wait for
  // the lines in vain.
  await page.mouse.move(box.x + box.width - 24, box.y + box.height / 2);
  await expect.poll(() => isUncovered(link)).toBe(true);
}

/**
 * The height from the top of an element to the end of the page. Compare the
 * window with it to control which of the last sections can reach the top, so
 * that a test doesn't depend on how long the page is.
 */
export function getHeightToPageEnd(locator: Locator) {
  return locator.evaluate((element) => {
    const { bottom } = document.documentElement.getBoundingClientRect();
    return Math.ceil(bottom - element.getBoundingClientRect().top);
  });
}
