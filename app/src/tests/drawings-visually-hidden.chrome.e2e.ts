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
import { expectHeard, showHeardDrawing } from "./drawings-heard.e2e-helper.ts";

const path = "/react/components/visually-hidden/";

test("the drawing says what the browser gives for each name", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, "a button and three links");
  const rows = figure.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  const button = rows.nth(0);
  await expectHeard(button, button.getByRole("button"), ["Delete", "button"]);
  for (const [index, name] of [
    "Learn more",
    "Learn more about Mars",
    "Mars",
  ].entries()) {
    const row = rows.nth(index + 1);
    const link = row.getByRole("link");
    await expectHeard(row, link, [name, "link"]);
    // People see the same text in all of them.
    await expect(link).toContainText("Learn more");
  }
});

test("no text of the drawing is cut off at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, "a button and three links");
  const rows = figure.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  const cut = await rows.evaluateAll((elements) =>
    elements.filter((element) => element.scrollWidth > element.clientWidth),
  );
  expect(cut).toHaveLength(0);
});
