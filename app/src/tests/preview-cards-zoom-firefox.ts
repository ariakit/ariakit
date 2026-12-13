/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { FrameLocator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// A browser zoom of 110% gives the preview cards fractional widths, which the
// style of a frame rounds to fewer digits. A setting of Firefox renders the
// page at that pixel ratio.
test.use({
  launchOptions: { firefoxUserPrefs: { "layout.css.devPixelsPerPx": "1.1" } },
});

/**
 * Counts the resize messages that the preview page in the frame gets. The
 * message only turns off the transitions of the page for a moment, so the page
 * shows nothing of it.
 */
async function countResizeMessages(frame: FrameLocator) {
  const root = frame.locator("html");
  await root.evaluate(() => {
    let count = 0;
    window.addEventListener("message", (event) => {
      if (event.data?.action !== "resize") return;
      count += 1;
      document.documentElement.dataset.resizeMessages = String(count);
    });
  });
  return () => root.getAttribute("data-resize-messages");
}

test("preview frames that come near the screen without a resize send no resize message", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const iframe = page.locator('iframe[title="App Shell"]');
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  // The card must have a width that the style of the frame rounds, or the test
  // checks nothing.
  const roundsWidth = await iframe.evaluate((element) => {
    if (!(element instanceof HTMLIFrameElement)) return false;
    const width = element.parentElement?.getBoundingClientRect().width;
    return element.style.width !== `${width}px`;
  });
  expect(roundsWidth).toBe(true);
  const getResizeMessages = await countResizeMessages(frame);

  // The frame goes away from the screen and comes near it again, with no change
  // to its card.
  await page.locator('iframe[title="Dashboard"]').scrollIntoViewIfNeeded();
  await expect(iframe).not.toBeInViewport();
  await iframe.scrollIntoViewIfNeeded();
  await expect(iframe).toBeInViewport();
  // The docs page sees the frame come near on the next frame, and a frame that
  // missed a resize gets the message two frames after that. The message arrives
  // before the frame after that.
  await flushFrames(page, 4);
  expect(await getResizeMessages()).toBeNull();
});
