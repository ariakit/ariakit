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
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/tooltip/";

test("the tooltip drawing says what stops the tooltip and its arrow", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "A tooltip near the edges");
  const across = figure.getByRole("slider", { name: "Place of the button" });
  const above = figure.getByRole("slider", { name: "Space above" });
  const result = figure.getByRole("status");
  await expect(getLabels(figure)).toHaveText(["8"]);
  await expect(result).toHaveText(
    "The tooltip stops 8px before the edge. Its arrow still points to the middle of the button.",
  );
  await across.fill("50");
  await expect(getLabels(figure)).toHaveCount(0);
  await expect(result).toHaveText(
    "The tooltip and its arrow are in the middle of the button.",
  );
  // The steps below can keep the text of the one before. So only frames tell
  // that the tooltip moved and that the drawing measured it, each on a later
  // frame.
  const waitForDrawing = () => flushFrames(page, 4);
  for (const key of ["Home", "End"]) {
    await across.press(key);
    await waitForDrawing();
    await expect(getLabels(figure)).toHaveText(["8"]);
    await expect(result).toHaveText(
      "The tooltip stops 8px before the edge. Its arrow stops before the round corner.",
    );
  }
  // The tooltip, its arrow, and the space before the edge need 52px.
  await above.fill("52");
  await waitForDrawing();
  await expect(result).toHaveText(
    "The tooltip stops 8px before the edge. Its arrow stops before the round corner.",
  );
  await above.fill("51");
  await expect(result).toContainText("too little room above the button");
  await above.press("Home");
  await waitForDrawing();
  await expect(result).toContainText("too little room above the button");
  // The open tooltip goes back only when it doesn't fit below the button.
  await above.fill("52");
  await waitForDrawing();
  await expect(result).toContainText("There was too little room above");
  await above.press("End");
  await expect(result).toHaveText(
    "The tooltip stops 8px before the edge. Its arrow stops before the round corner.",
  );
});

test("the tooltip of the drawing isn't the one that a person sees", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "A tooltip near the edges");
  await expect(figure.getByText("Show all alerts")).toBeVisible();
  // With an active tooltip on the page, this one would show at once.
  const bold = page.getByRole("button", { name: "Bold", exact: true });
  await bold.scrollIntoViewIfNeeded();
  await bold.hover();
  const tooltip = page.locator(".ui-tooltip", { hasText: "Bold" });
  await expect(tooltip).toBeVisible();
  await expect(tooltip).not.toHaveAttribute("data-instant");
  await expect(figure.getByText("Show all alerts")).toBeAttached();
});

test("the menu of the site closes on Escape with the tooltip of the drawing behind it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await gotoAndSettle(page, path);
  await page.getByRole("button", { name: "Menu, Tooltip" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  const link = menu.getByRole("link").first();
  await expect(link).toBeVisible();
  const figure = await showDrawing(page, "A tooltip near the edges");
  await link.press("Escape");
  await expect(menu).toBeHidden();
  await expect(figure.getByText("Show all alerts")).toBeAttached();
});

for (const fontSize of [16, 20]) {
  test(`the tooltip drawing has room for its value on a phone with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, "A tooltip near the edges");
    const across = figure.getByRole("slider", { name: "Place of the button" });
    const above = figure.getByRole("slider", { name: "Space above" });
    for (const vertical of ["Home", "End"]) {
      await above.press(vertical);
      for (const horizontal of ["Home", "End"]) {
        await across.press(horizontal);
        await expect(figure.getByRole("status")).toContainText("8px");
        await expectReadableLabels(page, figure, 1);
      }
    }
  });
}
