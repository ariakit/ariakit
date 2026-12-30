/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// The drawings measure the real components, but the names of the zones and the
// next press come from copies of what the components do. These tests fail when
// the two drift apart.

test("the centered column drawing says what it measures", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const figure = page.getByRole("figure", { name: "centered column" });
  await figure.scrollIntoViewIfNeeded();
  const width = figure.getByRole("slider", { name: "Window width" });
  const navigation = figure.getByRole("switch", { name: "Navigation" });
  const contents = figure.getByRole("switch", { name: "Contents" });
  const zone = figure.getByRole("status");
  const mainCenter = figure.getByText("center of main", { exact: true });
  const offset = figure.getByText(/^-?\d+ off center$/);

  // With one sidebar, the column is in the center of the window from 1350px.
  await expect(offset).toHaveText(/off center/);
  await width.fill("1350");
  await expect(zone).toContainText("Centered on the window.");
  await expect(offset).toHaveText("0 off center");
  await expect(mainCenter).toBeVisible();
  await width.fill("1330");
  await expect(zone).toContainText("Giving way.");
  await expect(offset).toHaveText("10 off center");
  // On a small window, the column is in the center of main.
  await width.fill("1000");
  await expect(zone).toContainText("Centered in what’s left.");
  await expect(offset).toHaveText("128 off center");

  // Two sidebars with the same width leave the center of main in the center of
  // the window.
  await contents.check();
  await expect(offset).toHaveText("0 off center");
  await expect(mainCenter).toBeHidden();
  await width.fill("1440");
  await expect(zone).toContainText("Centered on the window.");
  await expect(offset).toHaveText("0 off center");
  await expect(mainCenter).toBeHidden();
  await expect(figure.getByText("128", { exact: true })).toHaveCount(2);

  await navigation.uncheck();
  await width.fill("1000");
  await expect(zone).toContainText("Centered in what’s left.");
  await expect(offset).toHaveText("-128 off center");
  await expect(mainCenter).toBeVisible();
});

test("a press scrolls the row by the distance in the drawing", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/carousel/");
  const figure = page.getByRole("figure", { name: "row of cards" });
  await figure.scrollIntoViewIfNeeded();
  const row = figure.getByRole("list", { name: "Integrations" });
  const nextPress = figure.getByText(/^next press \d+$/);
  const next = figure.getByRole("button", { name: "Scroll forward" });
  const getScroll = () => row.evaluate((element) => element.scrollLeft);

  for (const step of ["item", "view"]) {
    await figure.getByRole("radio", { name: `$step=“${step}”` }).check();
    await row.evaluate((element) => element.scrollTo({ left: 0 }));
    await expect.poll(getScroll).toBe(0);
    for (let press = 0; press < 2; press++) {
      // The label follows the row on the next frame, which no page state
      // reports.
      await flushFrames(page);
      const from = await getScroll();
      const label = (await nextPress.textContent()) ?? "";
      const distance = Number(label.replace(/\D/g, ""));
      expect(distance).toBeGreaterThan(0);
      await next.click();
      // The label rounds the distance.
      await expect
        .poll(async () => Math.abs((await getScroll()) - from - distance))
        .toBeLessThanOrEqual(1);
    }
  }
});
