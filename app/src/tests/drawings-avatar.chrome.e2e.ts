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

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the drawing says what the browser gives for each avatar at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/avatar/");
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    const figure = await showHeardDrawing(page, "screen reader reads for av");
    const rows = figure.getByRole("listitem");
    await expect(rows).toHaveCount(4);
    // The initials in the hidden avatar are not in the line.
    const beside = rows.nth(0);
    await expect(beside.locator("p").first()).toHaveText("HKHana");
    await expectHeard(beside, beside.locator("p").first(), ["Hana", "text"]);
    await expectHeard(rows.nth(1), rows.nth(1).getByRole("img"), [
      "Maya Chen, available",
      "image",
    ]);
    await expectHeard(rows.nth(2), rows.nth(2).getByRole("button"), [
      "Account",
      "button",
    ]);
    const group = rows.nth(3).getByRole("group");
    const lines = [
      ["Project members", "group"],
      ["Sam Ortega", "image"],
      ["Tom Becker", "image"],
      ["3 more members", "image"],
    ];
    await expect.poll(() => getHeard(rows.nth(3))).toEqual(lines);
    const elements = [group, ...(await group.getByRole("img").all())];
    expect(elements).toHaveLength(lines.length);
    for (const [index, element] of elements.entries()) {
      await expectBrowserHeard(element, lines[index] ?? []);
    }
    await expectRoomForHeard(figure, 7);
  });
}
