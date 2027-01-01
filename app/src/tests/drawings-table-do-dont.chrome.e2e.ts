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
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/recipes/table/";

testDoDontFit(path, {
  "A table with prices at the end": {
    do: "Line up prices at the end of the column.",
    dont: "Start prices where text starts.",
  },
});

// A table scrolls inside its own container, which the tests above don't see.
test("the prices fit on a small phone with larger text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await gotoAndSettle(page, path);
  await page.addStyleTag({ content: "html { font-size: 24px !important }" });
  const { good, bad } = await showDoDont(
    page,
    "A table with prices at the end",
  );
  for (const scene of [good, bad]) {
    const hidden = await scene
      .locator(".ui-table-scroller")
      .evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(hidden).toBe(0);
  }
});
