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
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  countRequests,
  getTransferSizes,
  skipWithoutCache,
} from "./app-prefetch.e2e-helper.ts";

// Safari isn't here because Playwright runs it without an HTTP cache. The
// recipes here have no photos, because `routePhotos` turns the cache off too.

const path = "/react/recipes/copy-button/";

test.beforeEach(({ page }) => skipWithoutCache(page, path));

test("click on a link reuses the page that hover fetched", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  const link = page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ });
  await link.hover();
  // The hover fetches a whole page, so it gets the time of the test.
  await expect
    .poll(() => getTransferSizes(page, path), { timeout: 0 })
    .toEqual([expect.any(Number)]);
  await link.click();
  await expect(
    page.getByRole("heading", { name: "Copy Button", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  await expect
    .poll(() => getTransferSizes(page, path))
    .toEqual([expect.any(Number), 0]);
});

test("a second hover fetches the page again once the copy is old", async ({
  page,
}) => {
  await page.clock.install();
  await gotoAndSettle(page, "/react/recipes/callout/");
  const count = countRequests(page, path);
  const navigation = page.getByRole("navigation", { name: "Site" });
  const link = navigation.getByRole("link", { name: /^Copy Button/ });
  const currentLink = navigation.getByRole("link", { name: /^Callout/ });
  await link.hover();
  await expect.poll(count).toBe(1);
  await currentLink.hover();
  await link.hover();
  // Longer than the pointer has to stay on a link.
  await page.waitForTimeout(300);
  expect(count()).toBe(1);
  await currentLink.hover();
  await page.clock.fastForward(61_000);
  await link.hover();
  await expect.poll(count).toBe(2);
  // The same link gets the focus again, as after a while in another window.
  await link.focus();
  await link.blur();
  // The first focus must not load the page once the clock goes forward.
  await page.waitForTimeout(300);
  expect(count()).toBe(2);
  await page.clock.fastForward(61_000);
  await link.focus();
  await expect.poll(count).toBe(3);
});

test("a link that loses the focus or the pointer at once fetches nothing", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  const count = countRequests(page, path);
  const link = page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ });
  await link.evaluate((element) => {
    element.focus();
    element.blur();
  });
  // Longer than the focus has to stay on a link. The pointer shares its timer,
  // so it can't come before the delay ends.
  await page.waitForTimeout(300);
  expect(count()).toBe(0);
  await link.evaluate((element) => {
    // The pointer leaves the window, so it enters no other element.
    element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    element.dispatchEvent(new PointerEvent("pointerout", { bubbles: true }));
  });
  await page.waitForTimeout(300);
  expect(count()).toBe(0);
});

test("a pointer that leaves something else keeps the load of the focused link", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  const count = countRequests(page, path);
  const link = page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ });
  await link.evaluate((element) => {
    element.focus();
    // The pointer leaves the window, and it wasn't on a link.
    document.body.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true }),
    );
  });
  await expect.poll(count).toBe(1);
});

test("focus on a link fetches the page after a navigation too", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  const navigation = page.getByRole("navigation", { name: "Site" });
  await navigation.getByRole("link", { name: /^List/ }).click();
  await expect(
    page.getByRole("heading", { name: "List", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  // The pointer stays on the link that it clicked.
  await navigation.getByRole("link", { name: /^Copy Button/ }).focus();
  await expect
    .poll(() => getTransferSizes(page, path), { timeout: 0 })
    .toEqual([expect.any(Number)]);
});
