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

const path = "/react/components/role/";
const name = "three tags";

test("the drawing says what the browser gives for each tag", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, name);
  const rows = figure.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  // The tag comes before its line, which has the same text.
  const tag = figure.getByText("Free").first();
  await expectHeard(rows.nth(0), tag, ["Free", "text"]);
  await expectHeard(
    rows.nth(1),
    figure.getByRole("link", { name: "Updates" }),
    ["Updates", "link"],
  );
  await expectHeard(
    rows.nth(2),
    figure.getByRole("img", { name: "4 of 5 stars" }),
    ["4 of 5 stars", "image"],
  );
});

test("the Tab key goes to the link of the drawing", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, name);
  // The Tab key starts from the place of the last click.
  await figure.getByText("Free").first().click();
  await page.keyboard.press("Tab");
  await expect(figure.getByRole("link", { name: "Updates" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#accessibility$/);
});

test("no text of the drawing is cut off at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, name);
  const rows = figure.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  const cut = await rows.evaluateAll((elements) =>
    elements.filter((element) => element.scrollWidth > element.clientWidth),
  );
  expect(cut).toHaveLength(0);
});
