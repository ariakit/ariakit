/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDrawing } from "./drawings.e2e-helper.ts";
import { getCenter, swipe } from "./touch.e2e-helper.ts";

// On a touch screen, the site stops what scrolls in an inactive drawing.
async function showStoppedDrawing(page: Page) {
  await gotoAndSettle(page, "/react/recipes/table-of-contents/");
  const name = "An article and its table of contents";
  const figure = await showDrawing(page, name);
  const article = figure.getByRole("group", { name: "Scrollable article" });
  // The drawing shows before the site stops the article.
  await expect(article).toHaveAttribute("data-preview-scroll-lock");
  return { figure, article };
}

// https://github.com/ariakit/ariakit/pull/9320#discussion_r5112356234
test("the table of contents follows the article before and after a tap", async ({
  page,
}) => {
  const { figure, article } = await showStoppedDrawing(page);
  const scrolled = figure.getByRole("slider", { name: "Scrolled" });
  const result = figure.getByRole("status");
  await expect(result).toHaveText(
    "The line is in “Intro”, so its link is current. The bar covers 2 rows, for the sections on the screen.",
  );
  await scrolled.press("End");
  await expect(result).toContainText(
    "The line is in “Help”, so its link is current. The bar covers 3 rows, for the sections on the screen.",
  );
  await expect(article).toHaveAttribute("data-preview-scroll-lock");
  for (const title of ["Custom", "Intro"]) {
    const link = figure.getByRole("link", { name: title });
    await link.tap();
    await expect(result).toContainText(`The line is in “${title}”`);
    await expect(link).toHaveAttribute("aria-current", "location");
  }
});

test("a swipe over the article scrolls the page until a tap", async ({
  page,
}) => {
  const { article } = await showStoppedDrawing(page);
  await article.evaluate((element) => {
    element.scrollIntoView({ block: "center", behavior: "instant" });
  });
  const getPageTop = () => page.evaluate(() => window.scrollY);
  const getArticleTop = () => article.evaluate((element) => element.scrollTop);

  const pageTop = await getPageTop();
  await swipe({ page, from: await getCenter(article), distance: 120 });
  await expect.poll(getPageTop).toBeGreaterThan(pageTop + 50);
  expect(await getArticleTop()).toBe(0);

  const { x, y } = await getCenter(article);
  await page.touchscreen.tap(x, y);
  await expect(article).not.toHaveAttribute("data-preview-scroll-lock");
  const nextPageTop = await getPageTop();
  await swipe({ page, from: await getCenter(article), distance: 120 });
  await expect.poll(getArticleTop).toBeGreaterThan(50);
  expect(await getPageTop()).toBe(nextPageTop);
});
