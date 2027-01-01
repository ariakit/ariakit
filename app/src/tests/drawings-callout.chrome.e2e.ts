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
import { expectRoomForHeard } from "./drawings-heard-room.e2e-helper.ts";
import {
  expectBrowserHeard,
  expectHeard,
  getHeard,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/callout/";

test("the callout drawing gives the icon equal spaces at any size", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "icon at the start of a callout");
  const size = figure.getByRole("slider", { name: "Text size" });
  const title = figure.getByRole("switch", { name: "Title" });
  const result = figure.getByRole("status");
  for (const [value, space] of [
    // Half a pixel, because the line of the text is an odd number of pixels.
    ["14", "14.5"],
    ["16", "16"],
    ["20", "20"],
    ["24", "24"],
  ] as const) {
    await size.fill(value);
    await expect(getLabels(figure)).toHaveText([space, space]);
    await expect(result).toHaveText(
      `The icon is as large as the text, ${value}px. It’s ${space}px from the side and ${space}px from the top, in the middle of the first line of the title.`,
    );
  }
  await title.uncheck();
  await expect(getLabels(figure)).toHaveText(["24", "24"]);
  await expect(result).toContainText("first line of the body");
  // The line through the middle of the icon is also in the middle of the text.
  const icon = await figure.locator("[role=note] svg").boundingBox();
  expect(icon).not.toBeNull();
  const line = await figure.getByText("Save the map").evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const [first] = range.getClientRects();
    return first ? (first.top + first.bottom) / 2 : null;
  });
  expect(line).not.toBeNull();
  const middle = (icon?.y ?? 0) + (icon?.height ?? 0) / 2;
  // Less than a pixel, which the drawing shows 4 times as large.
  expect(Math.abs(middle - (line ?? 0))).toBeLessThan(4);
});

test("the callout drawing leaves out the edge in dark mode", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "icon at the start of a callout");
  await expect(figure.getByRole("note")).toHaveCSS("border-top-width", "1px");
  await expect(getLabels(figure)).toHaveText(["16", "16"]);
});

for (const fontSize of [16, 20]) {
  test(`the callout drawing has room for its values on a phone with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, "icon at the start of a callout");
    const size = figure.getByRole("slider", { name: "Text size" });
    for (const key of ["Home", "End"]) {
      await size.press(key);
      await expectReadableLabels(page, figure, 2);
    }
  });
}

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the drawing says what the browser gives for each callout at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    const figure = await showHeardDrawing(page, "reads for the titles");
    const rows = figure.getByRole("listitem");
    await expect(rows).toHaveCount(3);
    await expectHeard(rows.nth(0), rows.nth(0).getByRole("note"), [
      "note",
      "Warning This key expires today.",
    ]);
    // The title doesn't show the word of the type.
    const lines = [
      ["note", "Caution: Delete the key This is final."],
      ["Delete the key", "heading", "level 3"],
    ];
    await expect.poll(() => getHeard(rows.nth(1))).toEqual(lines);
    const note = rows.nth(1).getByRole("note");
    await expectBrowserHeard(note, lines[0] ?? []);
    await expectBrowserHeard(note.getByRole("heading"), lines[1] ?? []);
    await expectHeard(rows.nth(2), rows.nth(2).getByRole("note"), [
      "note",
      "Tip Press F to search.",
    ]);
    await expectRoomForHeard(figure, 4);
  });
}
