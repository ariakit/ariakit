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
import { getBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { expectArrows, getHeight } from "./drawings-popup-focus.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

async function showDisclosureDrawing(page: Page) {
  await gotoAndSettle(page, "/react/components/disclosure/");
  const figure = await showDrawing(page, "the focus goes with a disclosure");
  return {
    figure,
    control: figure.getByRole("button", { name: "What are vegetables?" }),
    link: figure.getByRole("link", { name: "Read more" }),
    next: figure.getByRole("button", { name: "Ask a question" }),
    heading: figure.getByRole("switch", { name: "h3" }),
  };
}

test("the keys follow the disclosure drawing", async ({ page }) => {
  const { figure, control, link, next } = await showDisclosureDrawing(page);
  await expect(page.locator("body")).toBeFocused();
  for (const key of ["Enter", "Space"]) {
    await control.focus();
    await expectArrows(figure, control, { Enter: control, Tab: next });
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await expectArrows(figure, next, {});

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press(key);
    await expect(control).toBeFocused();
    await expectArrows(figure, control, { Enter: control, Tab: link });
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expectArrows(figure, link, { Tab: next });
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();

    await control.focus();
    await page.keyboard.press(key);
    await expect(link).toBeHidden();
    await expect(control).toBeFocused();
  }
});

test("the disclosure drawing says what the browser gives", async ({ page }) => {
  const { figure, control, link, heading } = await showDisclosureDrawing(page);
  const closed = ["What are vegetables?", "button", "collapsed"];
  const open = ["What are vegetables?", "button", "expanded"];
  await control.focus();
  // The heading is around the button, and adds its role to the line.
  const level = "heading level 3";
  await expect.poll(() => getHeard(figure)).toEqual([[...closed, level]]);
  expect(await getBrowserHeard(page)).toEqual(closed);
  await expect(
    figure.getByRole("heading", { name: "What are vegetables?", level: 3 }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect.poll(() => getHeard(figure)).toEqual([[...open, level]]);
  expect(await getBrowserHeard(page)).toEqual(open);

  await heading.uncheck();
  await expect.poll(() => getHeard(figure)).toEqual([open]);
  await expect(figure.getByRole("heading")).toHaveCount(0);

  await link.focus();
  const more = ["Read more", "link"];
  await expect.poll(() => getHeard(figure)).toEqual([more]);
  expect(await getBrowserHeard(page)).toEqual(more);
});

for (const width of [1280, 320]) {
  test(`the disclosure drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { figure, control, link } = await showDisclosureDrawing(page);
    const height = await getHeight(figure);
    await control.focus();
    await expectReadableLabels(page, figure, 2);
    await page.keyboard.press("Enter");
    await expect(link).toBeVisible();
    await expectReadableLabels(page, figure, 2);
    await page.keyboard.press("Tab");
    await expectReadableLabels(page, figure, 1);
    expect(await getHeight(figure)).toBe(height);
  });
}
