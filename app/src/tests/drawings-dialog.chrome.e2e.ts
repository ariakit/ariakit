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
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/dialog/";

test("the close button drawing gives the surface equal spaces", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "close button");
  const padding = figure.getByRole("slider", { name: "Padding" });
  const result = figure.getByRole("status");
  await expect(getLabels(figure)).toHaveText(["8", "8"]);
  await expect(result).toContainText("8px from the top and 8px from the side.");
  await expect(result).toContainText("around the same point");
  await padding.fill("3");
  await expect(getLabels(figure)).toHaveText(["4", "4"]);
  await expect(result).toContainText("around the same point");
  await padding.press("Home");
  await expect(getLabels(figure)).toHaveCount(0);
  await expect(result).toContainText("fills the corner");
  await padding.press("End");
  await expect(getLabels(figure)).toHaveText(["16", "16"]);
  await expect(result).toContainText("Its corner stays 6px round");
});

test("the close button drawing leaves out the edge in dark mode", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "close button");
  const dialog = figure.getByRole("dialog", { name: "Edit" });
  await expect(dialog).toHaveCSS("border-top-width", "1px");
  await expect(getLabels(figure)).toHaveText(["8", "8"]);
  await expect(figure.getByRole("status")).toContainText("the same point");
});

test("the dialog of a drawing leaves the page alone until it's used", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "close button");
  const dialog = figure.getByRole("dialog", { name: "Edit" });
  const padding = figure.getByRole("slider", { name: "Padding" });
  // It opens with the page, and takes neither the focus nor an Escape that
  // isn't for it.
  await expect(page.locator("body")).toBeFocused();
  await padding.press("Escape");
  await padding.click();
  await expect(dialog).toHaveAttribute("data-open");
  // The dialog covers the button that opens it, so the Tab key skips it.
  const dismiss = dialog.getByRole("button", { name: "Dismiss popup" });
  await padding.press("Shift+Tab");
  await expect(dismiss).toBeFocused();
  await dismiss.press("Shift+Tab");
  await expect(figure.locator(":focus")).toHaveCount(0);

  await dismiss.click();
  await expect(dialog).toBeHidden();
  await expect(getLabels(figure)).toHaveCount(0);
  const disclosure = figure.getByRole("button", { name: "Open" });
  await expect(disclosure).toBeFocused();
  await disclosure.press("Enter");
  await expect(dismiss).toBeFocused();
  await expect(getLabels(figure)).toHaveText(["8", "8"]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

// https://github.com/ariakit/ariakit/pull/9307#discussion_r5111350985
test("each dialog of the drawings closes on its own Escape", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const close = await showDrawing(page, "close button");
  const figure = await showDrawing(page, "A dialog in a window");
  const first = close.getByRole("dialog", { name: "Edit" });
  const last = figure.getByRole("dialog", { name: "Terms" });
  await first.getByRole("button", { name: "Dismiss popup" }).press("Escape");
  await expect(first).toBeHidden();
  await expect(last).toHaveAttribute("data-open");
  const disclosure = close.getByRole("button", { name: "Open" });
  await expect(disclosure).toBeFocused();
  await disclosure.press("Enter");
  await expect(first).toHaveAttribute("data-open");
  await last.getByRole("button", { name: "Dismiss popup" }).press("Escape");
  await expect(last).toBeHidden();
  await expect(first).toHaveAttribute("data-open");
});

test("the menu of the site closes on Escape with a dialog of a drawing behind it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await gotoAndSettle(page, path);
  await page.getByRole("button", { name: "Menu, Dialog" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  const link = menu.getByRole("link").first();
  await expect(link).toBeVisible();
  const figure = await showDrawing(page, "close button");
  await link.press("Escape");
  await expect(menu).toBeHidden();
  await expect(figure.getByRole("dialog")).toHaveAttribute("data-open");
});

test("the dialogs of the drawings add no heading to the page", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const close = await showDrawing(page, "close button");
  await expect(close.getByRole("dialog", { name: "Edit" })).toBeVisible();
  await expect(close.getByRole("heading")).toHaveCount(0);
  const figure = await showDrawing(page, "A dialog in a window");
  await expect(figure.getByRole("dialog", { name: "Terms" })).toBeVisible();
  await expect(figure.getByRole("heading")).toHaveCount(0);
});

test("the window drawing says what limits the size of a dialog", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "A dialog in a window");
  const width = figure.getByRole("slider", { name: "Window width" });
  const height = figure.getByRole("slider", { name: "Window height" });
  const result = figure.getByRole("status");
  await expect(getLabels(figure)).toHaveText(["400"]);
  await expect(result).toHaveText(
    "There’s room for the whole width, 400px. The dialog is as tall as its content.",
  );
  // The widest dialog and a space of 12px on both sides.
  await width.fill("424");
  await expect(getLabels(figure)).toHaveText(["400", "12", "12"]);
  await expect(result).toContainText("room for the whole width");
  await width.fill("416");
  await expect(getLabels(figure)).toHaveText(["392", "12", "12"]);
  await expect(result).toContainText("too narrow, so the dialog stays 12px");
  await height.press("Home");
  await expect(result).toContainText("It is also too short for the text");
  await width.press("End");
  await expect(result).toContainText("The window is too short for the text");

  await figure.getByRole("radio", { name: "Side sheet" }).check();
  await expect(getLabels(figure)).toHaveText(["400", "8"]);
  await expect(result).toContainText("except for 8px at each end");
  await width.press("Home");
  await expect(getLabels(figure)).toHaveText(["304", "8", "8"]);
});

test("the window drawing keeps its place when it starts", async ({ page }) => {
  // The stage is narrower here than the width that the server renders with.
  await page.setViewportSize({ width: 1100, height: 800 });
  await gotoAndSettle(page, path);
  const figure = page.getByRole("figure", { name: "A dialog in a window" });
  const stage = figure.locator("[data-drawing-box]");
  const before = await stage.boundingBox();
  await showDrawing(page, "A dialog in a window");
  const after = await stage.boundingBox();
  expect(before?.height).toBeGreaterThan(300);
  expect(after?.height).toBeCloseTo(before?.height ?? 0, 0);
});

for (const fontSize of [16, 20]) {
  test(`the dialog drawings have room for their values on a phone with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const close = await showDrawing(page, "close button");
    const padding = close.getByRole("slider", { name: "Padding" });
    // The spaces are parts of the text size of the page.
    const unit = fontSize / 4;
    await expect(getLabels(close)).toHaveText([`${unit * 2}`, `${unit * 2}`]);
    await expectReadableLabels(page, close, 2);
    await padding.press("End");
    await expect(getLabels(close)).toHaveText([`${unit * 4}`, `${unit * 4}`]);
    await expectReadableLabels(page, close, 2);
    await padding.press("Home");
    await expect(getLabels(close)).toHaveCount(0);

    const figure = await showDrawing(page, "A dialog in a window");
    const width = figure.getByRole("slider", { name: "Window width" });
    const height = figure.getByRole("slider", { name: "Window height" });
    for (const key of ["End", "Home"]) {
      await height.press(key);
      await width.press("Home");
      await expectReadableLabels(page, figure, 3);
      await figure.getByRole("radio", { name: "Side sheet" }).check();
      await expectReadableLabels(page, figure, 3);
      await figure.getByRole("radio", { name: "Center" }).check();
    }
  });
}
