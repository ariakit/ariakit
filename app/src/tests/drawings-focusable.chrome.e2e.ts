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
  expectHeard,
  expectSameHeight,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";

const path = "/react/components/focusable/";
const name = "a scrollable area";

test("the drawing says what the browser gives for the area", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, name);
  // Without a name, it has no role to find it with.
  const area = figure.locator("[data-part=area]");
  const label = figure.getByRole("switch", { name: "aria-label" });
  const caption = figure.getByRole("status");
  await expectHeard(figure, area, ["Ferry times", "region"]);
  await expect(caption).toContainText("says what it is");
  await label.uncheck();
  await expectHeard(figure, area, [
    "8:15 Lisbon 9:40 Porto 11:05 Faro 1:30 Braga",
    "text",
  ]);
  await expect(caption).toContainText("without a name");
});

for (const width of [1280, 320]) {
  test(`the drawing of the area keeps its height at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showHeardDrawing(page, name);
    const label = figure.getByRole("switch", { name: "aria-label" });
    await expectSameHeight(figure, () => label.uncheck());
  });
}
