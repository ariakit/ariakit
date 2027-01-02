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
import {
  expectBrowserHeard,
  expectSameHeight,
  getHeard,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

test("the skeleton drawing has a placeholder as tall as its content", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const figure = await showDrawing(page, "placeholder and the content");
  const shown = figure.getByRole("slider", { name: "Content over" });
  const result = figure.getByRole("status");
  const copies = figure.locator("[data-copy]");

  // The content of the page can be behind the placeholder or in front of it.
  for (const key of ["Home", "End"]) {
    await shown.press(key);
    await expect(getLabels(figure)).toHaveText([/^line \d/, /^bar \d/]);
    await expect(result).toContainText("Both are equally tall");
  }
  const heights = await copies.evaluateAll((elements) =>
    elements.map((copy) => copy.getBoundingClientRect().height),
  );
  expect(heights).toHaveLength(2);
  expect(heights[0]).toBeGreaterThan(0);
  expect(heights[1]).toBeCloseTo(heights[0] ?? 0, 0);

  // The bar is shorter than the line of the name.
  const [line, bar] = (await getLabels(figure).allTextContents()).map((text) =>
    Number(text.replace(/^\D+/, "")),
  );
  expect(bar).toBeGreaterThan(0);
  expect(line).toBeGreaterThan(bar ?? 0);
});

for (const fontSize of [16, 20]) {
  test(`the skeleton drawing has room for its values at 320px with a font size of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, "/react/recipes/skeleton/");
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, "placeholder and the content");
    await expectReadableLabels(page, figure, 2);
  });
}

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the drawing says what the browser gives while it loads at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/skeleton/");
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    const figure = await showHeardDrawing(page, "while a profile loads");
    const group = figure.getByRole("group", { name: "Profile" });
    const texts = group.getByRole("paragraph");
    const status = figure.getByRole("status");
    const button = group.getByRole("button", { name: "Message" });
    const line = figure.locator("[data-heard]:visible", { hasText: "Message" });
    const expectLines = async (
      lines: [element: Locator, heard: string[]][],
    ) => {
      await expect
        .poll(() => getHeard(figure))
        .toEqual(lines.map(([, heard]) => heard));
      for (const [element, heard] of lines) {
        await expectBrowserHeard(element, heard);
      }
    };
    // Screen readers can skip a message in a busy region.
    await expect(group.getByRole("status")).toHaveCount(0);
    // The placeholders give nothing, so the two texts have no line.
    await expectLines([
      [status, ["status", "Loading profile"]],
      [group, ["Profile", "group", "busy"]],
      [button, ["Message", "button", "unavailable"]],
    ]);
    const box = await line.boundingBox();
    expect(box).not.toBeNull();
    const loading = figure.getByRole("switch", { name: "Loading" });
    await expectSameHeight(figure, () => loading.uncheck());
    await expectLines([
      [status, ["status", "Profile loaded"]],
      [group, ["Profile", "group"]],
      [texts.nth(0), ["Maya Li", "text"]],
      [texts.nth(1), ["Designer", "text"]],
      [button, ["Message", "button"]],
    ]);
    // The lines of the texts had their place before, so this one didn't move.
    expect((await line.boundingBox())?.y).toBe(box?.y);
  });
}

test("only a switch and its label change a drawing", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const figure = await showHeardDrawing(page, "while a profile loads");
  const loading = figure.getByRole("switch", { name: "Loading" });
  const label = figure.getByText("Loading", { exact: true });
  await loading.scrollIntoViewIfNeeded();
  await expect(loading).toBeChecked();
  const box = await label.boundingBox();
  const figureBox = await figure.boundingBox();
  expect(box).not.toBeNull();
  expect(figureBox).not.toBeNull();
  if (!box || !figureBox) return;
  const y = box.y + box.height / 2;
  // The empty space after the label, near it and at the end of the drawing.
  for (const x of [
    box.x + box.width + 24,
    figureBox.x + figureBox.width - 24,
  ]) {
    await page.mouse.click(x, y);
    await expect(loading).toBeChecked();
  }
  await label.click();
  await expect(loading).not.toBeChecked();
});
