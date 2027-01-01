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
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/copy-button/";
const name = "A copy button and its two texts";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

for (const [width, fontSize] of [
  [1440, 16],
  [1440, 20],
  [320, 16],
  [320, 20],
  // The zoom follows the font too, not only the width of the drawing.
  [375, 24],
  [640, 24],
] as const) {
  test(`the copy button keeps its width at ${width}px with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, name);
    const button = figure.getByRole("button");
    const result = figure.getByRole("status");
    // The labels are the width of the button, the spaces before and after the
    // text that shows, and the name of the other text.
    const label = getLabels(figure).first();

    await expect(result).toContainText("“Copy link” is the longer text");
    await expect(label).toHaveText(/^\d+(\.\d)?$/);
    const buttonWidth = `${await label.textContent()}`;
    await expect(getLabels(figure).last()).toHaveText("Copied");
    await expectReadableLabels(page, figure, 4);
    // The box of the drawing would cut off a button that is too large.
    await expect(button).toBeInViewport({ ratio: 1 });

    await button.click();
    await expect(button).toHaveAccessibleName("Copied");
    await expect(result).toContainText("“Copied” is shorter");
    await expect(result).toContainText(`still ${buttonWidth}px wide`);
    await expect(getLabels(figure).last()).toHaveText("Copy link");
    await expect(label).toHaveText(buttonWidth);
    await expectReadableLabels(page, figure, 4);
    await expect(button).toHaveAccessibleName("Copy link", {
      timeout: 10_000,
    });

    await figure.getByRole("radio", { name: "Copy", exact: true }).check();
    await expect(result).toContainText("“Copy” is shorter");
    await expect(label).not.toHaveText(buttonWidth);
    const shortWidth = `${await label.textContent()}`;
    await expectReadableLabels(page, figure, 4);
    await button.click();
    await expect(result).toContainText("“Copied” is the longer text");
    await expect(label).toHaveText(shortWidth);
    await expectReadableLabels(page, figure, 4);
  });
}

test("the copy button drawing leaves out the edge in dark mode", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const button = figure.getByRole("button");
  const [width, ...spaces] = await getLabels(figure).allTextContents();
  expect(spaces).toHaveLength(3);
  // The edge is a ring in light mode, and a part of the button in dark mode.
  await expect(button).toHaveCSS("border-right-width", "0px");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(button).toHaveCSS("border-right-width", "1px");
  await expect(getLabels(figure).first()).not.toHaveText(`${width}`);
  await expect(getLabels(figure)).toHaveText([/^\d+(\.\d)?$/, ...spaces]);
});

for (const fontSize of [16, 20]) {
  test(`the copy button drawing fits after a failed copy with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await gotoAndSettle(page, path);
    // A click permits clipboard writes in Chromium unless they are denied.
    const client = await page.context().newCDPSession(page);
    const { targetInfo } = await client.send("Target.getTargetInfo");
    await client.send("Browser.setPermission", {
      permission: { name: "clipboard-write" },
      origin: new URL(page.url()).origin,
      browserContextId: targetInfo.browserContextId,
      setting: "denied",
    });
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, name);
    const button = figure.getByRole("button");
    for (const text of ["Copy", "Copy link"]) {
      await figure.getByRole("radio", { name: text, exact: true }).check();
      await button.click();
      await expect(button).toHaveAccessibleName("Failed");
      await expect(figure.getByRole("status")).toContainText("“Failed” is");
      await expectReadableLabels(page, figure, 4);
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    // The button keeps the text of the failed copy after it goes away.
    await expect(button).toHaveAccessibleName("Copy link", { timeout: 10_000 });
    await expect(getLabels(figure).last()).toHaveText("Failed");
    await expectReadableLabels(page, figure, 4);
    await expect(button).toBeInViewport({ ratio: 1 });
  });
}

for (const width of [1280, 320]) {
  test(`the drawing says what the browser gives for each copy button at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showHeardDrawing(page, "three copy buttons");
    const items = figure.getByRole("listitem");
    const getHeight = () =>
      figure.evaluate((element) => element.getBoundingClientRect().height);
    const height = await getHeight();
    for (const [index, { before, after }] of [
      { before: "Copy link", after: "Copied" },
      { before: "Copy API key", after: "Copied" },
      // The label of the app wins over the result.
      { before: "Copy invite code", after: "Copy invite code" },
    ].entries()) {
      const item = items.nth(index);
      const button = item.getByRole("button");
      await expectHeard(item, button, [before, "button"]);
      await button.click();
      // The icon changes in each button, also when its name stays the same.
      await expect(button.locator("svg").nth(1)).toHaveAttribute(
        "data-show",
        "true",
      );
      await expectHeard(item, button, [after, "button"]);
      expect(await getHeight()).toBe(height);
    }
  });
}
