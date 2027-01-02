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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { getBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { expectArrows, getHeight } from "./drawings-popup-focus.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

async function showTooltipDrawing(page: Page) {
  await gotoAndSettle(page, "/react/components/tooltip/");
  const figure = await showDrawing(page, "the keys do with a tooltip");
  return {
    figure,
    tooltip: figure.getByRole("tooltip"),
    previous: figure.getByRole("button", { name: "Reply" }),
    // Without its label, the button has no name.
    anchor: figure.getByRole("button").nth(1),
    getSwitch: (name: string) => figure.getByRole("switch", { name }),
  };
}

test("the keys follow the tooltip drawing", async ({ page }) => {
  const { figure, tooltip, previous, anchor } = await showTooltipDrawing(page);
  await expect(page.locator("body")).toBeFocused();
  await expect(tooltip).toBeHidden();
  await previous.focus();
  await expectArrows(figure, previous, { Tab: anchor });
  await page.keyboard.press("Tab");
  await expect(anchor).toBeFocused();
  await expect(tooltip).toBeVisible();
  await expectArrows(figure, anchor, { Escape: anchor });
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await expect(anchor).toBeFocused();
  await expectArrows(figure, anchor, {});
});

test("the focus stays when the mouse shows the tooltip of the drawing", async ({
  page,
}) => {
  const { figure, tooltip, previous, anchor } = await showTooltipDrawing(page);
  await previous.focus();
  await anchor.hover();
  await expect(tooltip).toBeVisible();
  await expect(previous).toBeFocused();
  await expect(figure.getByRole("status")).toContainText(
    "the focus stays where it is",
  );
});

test("the focus stays on a switch when the mouse shows the tooltip of the drawing", async ({
  page,
}) => {
  const { figure, tooltip, anchor, getSwitch } = await showTooltipDrawing(page);
  const description = getSwitch("aria-describedby");
  await anchor.focus();
  await expectArrows(figure, anchor, { Escape: anchor });
  await description.click();
  await expect(tooltip).toBeHidden();
  await expect(figure.getByRole("status")).toContainText(
    "it shows again when the button gets the focus",
  );
  await anchor.hover();
  await expect(tooltip).toBeVisible();
  await expect(description).toBeFocused();
  await expect(figure.getByRole("status")).toContainText(
    "the focus stays where it is",
  );
  await expectArrows(figure, anchor, {});
});

test("the tooltip stays away from the arrow of the Escape key after a scroll", async ({
  page,
}) => {
  const { figure, tooltip, anchor } = await showTooltipDrawing(page);
  await anchor.focus();
  await expect(tooltip).toBeVisible();
  const getTop = () =>
    anchor.evaluate((element) => element.getBoundingClientRect().top);
  const top = await getTop();
  // Less room than the tooltip needs above the button.
  await page.evaluate((y) => window.scrollBy(0, y), top - 20);
  await expect.poll(getTop).toBeLessThan(21);
  // The tooltip finds its place in the frames after the scroll.
  await flushFrames(page);
  await page.evaluate((y) => window.scrollBy(0, y), 20 - top);
  await expect.poll(getTop).toBeGreaterThan(top - 1);
  await flushFrames(page);
  await expect(tooltip).toBeVisible();
  const box = await tooltip.boundingBox();
  expect(box && box.y + box.height).toBeLessThanOrEqual(top);
  await expectArrows(figure, anchor, { Escape: anchor });
});

test("the tooltip drawing says what the browser gives", async ({ page }) => {
  const { figure, previous, getSwitch } = await showTooltipDrawing(page);
  for (const [hasLabel, hasDescription] of [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ] as const) {
    await getSwitch("aria-label").setChecked(hasLabel);
    await getSwitch("aria-describedby").setChecked(hasDescription);
    await previous.focus();
    await page.keyboard.press("Tab");
    const heard = [
      hasLabel ? "Bookmark" : "no name",
      "button",
      ...(hasDescription ? ["Save for later"] : []),
    ];
    await expect.poll(() => getHeard(figure)).toEqual([heard]);
    // Chrome can add the description a moment after the tooltip opens.
    await expect.poll(() => getBrowserHeard(page)).toEqual(heard);
  }
});

for (const width of [1280, 320]) {
  test(`the tooltip drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { figure, tooltip, previous, getSwitch } =
      await showTooltipDrawing(page);
    const height = await getHeight(figure);
    await getSwitch("aria-label").uncheck();
    await previous.focus();
    await expectReadableLabels(page, figure, 1);
    await page.keyboard.press("Tab");
    await expect(tooltip).toBeVisible();
    await expect(figure.getByRole("status")).toContainText("Escape");
    await expectReadableLabels(page, figure, 1);
    expect(await getHeight(figure)).toBe(height);
  });
}
