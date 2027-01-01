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
  expectBrowserHeard,
  expectSameHeight,
  getHeard,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";

const path = "/react/components/heading/";
const name = "three headings";
const titles = ["Weekend in Porto", "Where to stay", "What to eat"];

test("the drawing says what the browser gives for each level", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, name);
  const slider = figure.getByRole("slider", { name: "level" });
  const render = figure.getByRole("switch", { name: "render" });
  const caption = figure.getByRole("status");
  for (const { level, nested } of [
    { level: 2, nested: 3 },
    { level: 5, nested: 6 },
    // The deepest level is 6.
    { level: 6, nested: 6 },
  ]) {
    await slider.fill(String(level));
    const expected = titles.map((title, index) => {
      return [title, "heading", `level ${index ? nested : level}`];
    });
    for (const isDiv of [false, true]) {
      await render.setChecked(isDiv);
      const element = isDiv ? `aria-level ${level}.` : `an h${level}.`;
      await expect(caption).toContainText(`is ${isDiv ? "a div" : element}`);
      await expect(caption).toContainText(element);
      await expect(caption).toContainText(`at level ${nested}`);
      await expect.poll(() => getHeard(figure)).toEqual(expected);
      for (const [index, title] of titles.entries()) {
        const heading = figure.getByRole("heading", { name: title });
        const tagName = isDiv ? "DIV" : `H${index ? nested : level}`;
        await expect(heading).toHaveJSProperty("tagName", tagName);
        await expectBrowserHeard(heading, expected[index] ?? []);
      }
    }
  }
});

for (const width of [1280, 320]) {
  test(`the drawing of the levels keeps its height at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showHeardDrawing(page, name);
    const slider = figure.getByRole("slider", { name: "level" });
    await expectSameHeight(figure, async () => {
      // The caption is longest here.
      await figure.getByRole("switch", { name: "render" }).check();
      await slider.fill("6");
    });
  });
}
