/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// The computed style writes a color in its own format, so the brand color goes
// through an element too.
function hasBrandEdge(box: Locator) {
  return box.evaluate((element) => {
    const probe = element.ownerDocument.createElement("div");
    probe.style.color = "var(--color-brand)";
    element.append(probe);
    const brand = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(element).borderTopColor === brand;
  });
}

test("a drawing scrolls instead of the page only after a click in it", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const view = page.getByRole("group", { name: "Scrollable window" });
  // This drawing is the last part of the page. At the end of the screen, the
  // page still has room to scroll down.
  await view.evaluate((element) => element.scrollIntoView({ block: "end" }));
  const figure = page.getByRole("figure", { name: "nested shells" });
  const box = figure.locator("> div").filter({ has: view });
  // The drawing measures its subject once it hydrated. The caption, which the
  // server renders, also has these words, but in lowercase.
  await expect(figure.getByText("inner Shell", { exact: true })).toBeVisible();
  // Where the drawing is on the screen shows how far the page scrolled. The
  // scroll position of the page also changes when an example above loads.
  const getTop = async () => (await view.boundingBox())?.y ?? 0;
  const getViewScroll = () => view.evaluate((element) => element.scrollTop);

  await view.hover();
  let top = await getTop();
  // The steps are small, so the pointer stays over the drawing.
  await page.mouse.wheel(0, -60);
  await expect.poll(getTop).toBeGreaterThan(top + 30);
  // The page also scrolls down first, not the drawing, which is at its top.
  top = await getTop();
  await page.mouse.wheel(0, 60);
  await expect.poll(getTop).toBeLessThan(top - 30);
  expect(await getViewScroll()).toBe(0);
  expect(await hasBrandEdge(box)).toBe(false);

  await view.click();
  await expect.poll(() => hasBrandEdge(box)).toBe(true);
  // WebKit applies the scroll change on a later rendering update, which no page
  // state reports.
  await flushFrames(page);
  top = await getTop();
  await page.mouse.wheel(0, 100);
  await expect.poll(getViewScroll).toBeGreaterThan(0);
  expect(Math.abs((await getTop()) - top)).toBeLessThan(30);

  await page.keyboard.press("Escape");
  await expect.poll(() => hasBrandEdge(box)).toBe(false);
  const viewScroll = await getViewScroll();
  top = await getTop();
  await page.mouse.wheel(0, -60);
  await expect.poll(getTop).toBeGreaterThan(top + 30);
  expect(await getViewScroll()).toBe(viewScroll);
});
