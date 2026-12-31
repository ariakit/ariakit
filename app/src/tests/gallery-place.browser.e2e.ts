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
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { isUncovered, openContents } from "./contents.e2e-helper.ts";

test("the gallery stays in the window as the table of contents gets its column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  // Records how far the gallery goes past the window, on each frame.
  await page.evaluate(() => {
    const output = document.createElement("output");
    output.id = "largest-overflow";
    output.hidden = true;
    document.documentElement.append(output);
    let largest = Number.NEGATIVE_INFINITY;
    const record = () => {
      const gallery = document.querySelector("[data-tile-band]");
      const { right = 0 } = gallery?.getBoundingClientRect() ?? {};
      const { clientWidth } = document.documentElement;
      largest = Math.max(largest, Math.round(right - clientWidth));
      output.value = String(largest);
      requestAnimationFrame(record);
    };
    record();
  });
  await page.setViewportSize({ width: 1512, height: 900 });
  const list = page
    .getByRole("navigation", { name: "On this page" })
    .locator("xpath=..");
  await expect(list).toHaveCSS("width", "304px");
  await expect(page.locator("#largest-overflow")).toHaveText("0");
});

// From 1216px, the gallery goes over the table of contents, so its place
// doesn't come from the columns of main alone.
for (const width of [1240, 1440, 1920]) {
  test(`the gallery goes from the site navigation to the lines at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/app-shell/");
    const grid = await page.locator(".preview-grid").first().boundingBox();
    const navigation = await page
      .getByRole("navigation", { name: "Site" })
      .boundingBox();
    if (!grid || !navigation) throw new Error("A box is missing");
    const gutter = 28;
    const linesWidth = 56;
    const end = await page.evaluate(() => document.documentElement.clientWidth);
    expect(grid.x).toBeCloseTo(navigation.x + navigation.width + gutter, 0);
    expect(grid.x + grid.width).toBeCloseTo(end - linesWidth - gutter, 0);
  });
}

// The rows are farther apart than the lines, so only their middle can be at the
// same height. Some labels of App Shell wrap.
for (const { id, width } of [
  { id: "carousel", width: 1440 },
  { id: "app-shell", width: 1440 },
  { id: "app-shell", width: 1100 },
]) {
  test(`the lines and the rows of ${id} have the same middle at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, `/react/recipes/${id}/`);
    const getMiddle = (items: Locator) =>
      items.filter({ visible: true }).evaluateAll((items) => {
        const boxes = items.map((item) => item.getBoundingClientRect());
        const first = boxes.at(0);
        const last = boxes.at(-1);
        if (!first || !last) return null;
        return (first.top + last.bottom) / 2;
      });
    const lines = page.locator("[data-app-toc-rail] > span");
    const rows = page
      .getByRole("navigation", { name: "On this page" })
      .getByRole("link");
    for (const top of [0, 1200]) {
      await page.evaluate((top) => window.scrollTo(0, top), top);
      const middle = await getMiddle(lines);
      if (middle == null) throw new Error("The page has no lines");
      expect(await getMiddle(rows)).toBeCloseTo(middle, 0);
    }
  });
}

// Table has a long list, with labels that wrap.
for (const height of [500, 700, 900]) {
  test(`a long table of contents stays between the text above the gallery and the footer at ${height}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height });
    await gotoAndSettle(page, "/react/recipes/table/");
    const contents = page.getByRole("navigation", { name: "On this page" });
    // Only the gallery hides the list, so the list must not start above it.
    const label = await contents.getByText("On this page").boundingBox();
    const gallery = await page.locator("[data-tile-band]").boundingBox();
    if (!label || !gallery) throw new Error("A box is missing");
    expect(label.y).toBeGreaterThanOrEqual(gallery.y);
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await expect(page.getByRole("contentinfo")).toBeInViewport();
    const last = contents.getByRole("link").last();
    await expect.poll(() => isUncovered(last)).toBe(true);
    const row = await last.boundingBox();
    const footer = await page.getByRole("contentinfo").boundingBox();
    if (!row || !footer) throw new Error("A box is missing");
    const space = footer.y - (row.y + row.height);
    expect(space).toBeGreaterThanOrEqual(0);
    // The list stays on the screen until the footer reaches it.
    expect(space).toBeLessThan(100);
  });
}

test("the gallery keeps the line at its top as it uncovers the table of contents", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/carousel/");
  await page.mouse.move(700, 80);
  const grid = await page.locator(".preview-grid").first().boundingBox();
  if (!grid) throw new Error("The page has no gallery");
  // The line and the crosshairs of the first example, above its content.
  const clip = { x: grid.x - 8, y: grid.y - 8, width: 600, height: 16 };
  const closed = await page.screenshot({ clip });
  await openContents(page);
  // The mask is there until the end of the wipe and after it.
  await expect(page.locator("[data-tile-band]")).toHaveCSS(
    "mask-position",
    /^100% 0/,
  );
  expect((await page.screenshot({ clip })).equals(closed)).toBe(true);
});
