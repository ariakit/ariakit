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
import { getBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { getContrasts, showContrastDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/toggle-button/";

test("only the inverted button stands out on light and dark pages", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showContrastDrawing(page, "pressed buttons");
  const lightness = figure.getByRole("slider", {
    name: "Lightness of the page",
  });
  // The ranges of the site in light and dark mode, and then a page in between.
  for (const { value, inverted, colored } of [
    { value: "100", inverted: true, colored: true },
    { value: "95", inverted: true, colored: true },
    { value: "15", inverted: true, colored: true },
    { value: "0", inverted: true, colored: true },
    { value: "45", inverted: false, colored: false },
  ]) {
    await lightness.fill(value);
    // The drawing measures the new page on the next frame, and the values of
    // the last page can also be right.
    await flushFrames(page);
    await expect
      .poll(async () => {
        const [first = 0, second = 0, third = 0] = await getContrasts(figure);
        return {
          inverted: first > 14,
          colored: second >= 3,
          quiet: third > 1 && third < 2,
        };
      })
      .toEqual({ inverted, colored, quiet: true });
  }
});

test("the names of the pressed buttons fit on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showContrastDrawing(page, "pressed buttons");
  const names = figure.getByRole("listitem").locator(".truncate");
  await expect(names).toHaveText([
    "$selectedInvert",
    "$selectedLayer=“danger”",
    "$selectedOffset={2}",
  ]);
  const cut = await names.evaluateAll((elements) =>
    elements.filter((element) => element.scrollWidth > element.clientWidth),
  );
  expect(cut).toHaveLength(0);
});

test("the drawing says what the browser gives for each toggle button", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = page.getByRole("figure", { name: "What a screen reader" });
  await figure.scrollIntoViewIfNeeded();
  for (const { before, after } of [
    {
      before: ["Shuffle", "toggle button", "pressed"],
      after: ["Shuffle", "toggle button", "not pressed"],
    },
    { before: ["Play", "button"], after: ["Pause", "button"] },
    {
      before: ["Menu", "button", "collapsed"],
      after: ["Menu", "button", "expanded"],
    },
    {
      before: ["Like", "toggle button", "pressed", "129 likes"],
      after: ["Like", "toggle button", "not pressed", "128 likes"],
    },
  ]) {
    const row = figure
      .getByRole("listitem")
      .filter({ has: page.getByRole("button", { name: before[0] }) });
    // The row keeps its place when the name of its button changes.
    const index = await row.evaluate((element) =>
      Array.from(element.parentElement?.children ?? []).indexOf(element),
    );
    const item = figure.getByRole("listitem").nth(index);
    const button = item.getByRole("button");
    await expect
      .poll(() => getHeard(item), { timeout: 15_000 })
      .toEqual([before]);
    await button.focus();
    expect(await getBrowserHeard(page)).toEqual(before);
    await button.click();
    await expect.poll(() => getHeard(item)).toEqual([after]);
    expect(await getBrowserHeard(page)).toEqual(after);
  }
});

for (const width of [1280, 320]) {
  test(`the rows of the toggle buttons keep their height at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = page.getByRole("figure", { name: "What a screen reader" });
    await figure.scrollIntoViewIfNeeded();
    const items = figure.getByRole("listitem");
    await expect
      .poll(async () => (await getHeard(figure)).length, { timeout: 15_000 })
      .toBe(4);
    for (const item of await items.all()) {
      const getHeight = () =>
        item.evaluate((element) => element.getBoundingClientRect().height);
      const height = await getHeight();
      const heard = await getHeard(item);
      await item.getByRole("button").click();
      await expect.poll(() => getHeard(item)).not.toEqual(heard);
      expect(await getHeight()).toBe(height);
      const overflow = await item.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
}
