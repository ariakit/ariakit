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
import { getHeard, showHeardDrawing } from "./drawings-heard.e2e-helper.ts";

const drawings = [
  { page: "breadcrumb", name: "What a screen reader reads for each step" },
  { page: "navigation", name: "What a screen reader reads for four links" },
  { page: "list", name: "What a screen reader reads for three rows" },
  { page: "carousel", name: "What a screen reader reads for each part" },
];

for (const drawing of drawings) {
  for (const fontSize of [16, 20]) {
    test(`the lines of the ${drawing.page} drawing move nothing when they show with a ${fontSize}px font`, async ({
      page,
    }) => {
      // A narrow screen breaks the longest lines.
      await page.setViewportSize({ width: 320, height: 900 });
      await gotoAndSettle(page, `/react/recipes/${drawing.page}/`);
      await page.addStyleTag({
        content: `html { font-size: ${fontSize}px !important }`,
      });
      const figure = page.getByRole("figure", { name: drawing.name });
      const getHeight = () =>
        figure.evaluate((element) => element.getBoundingClientRect().height);
      // The script of the drawing only runs once it's in view.
      expect(await getHeard(figure)).toEqual([]);
      const height = await getHeight();
      await showHeardDrawing(page, drawing.name);
      expect(await getHeight()).toBe(height);
    });
  }
}
