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
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/portal/";
const name = "order of the Tab key";

function getFocusedText(page: Page) {
  return page.evaluate(() => document.activeElement?.textContent);
}

/** Presses a key that moves the focus, and waits until the portal is ready. */
async function pressTab(page: Page, key: "Tab" | "Shift+Tab") {
  await page.keyboard.press(key);
  // The portal changes the tab stops in it a frame after the focus leaves it.
  // No person is that fast, but the next key of this test can be.
  await flushFrames(page);
}

// The drawing has its own copy of the order, so this test fails when the two
// drift apart.
for (const preserveTabOrder of [true, false]) {
  test(`the Tab key follows the portal drawing with preserveTabOrder ${preserveTabOrder}`, async ({
    page,
  }) => {
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    const toggle = figure.getByRole("switch", { name: "preserveTabOrder" });
    await toggle.setChecked(preserveTabOrder);
    const names = preserveTabOrder
      ? ["Archive", "Undo", "Reply"]
      : ["Archive", "Reply", "Undo"];
    await expect(figure.getByRole("status")).toContainText(
      `goes to ${names[0]}, ${names[1]}, and then ${names[2]}.`,
    );
    await figure.getByRole("button", { name: "Archive" }).focus();
    for (const name of names.slice(1)) {
      await pressTab(page, "Tab");
      await expect.poll(() => getFocusedText(page)).toBe(name);
    }
    await pressTab(page, "Tab");
    await expect(toggle).toBeFocused();
    for (const name of names.toReversed()) {
      await pressTab(page, "Shift+Tab");
      await expect.poll(() => getFocusedText(page)).toBe(name);
    }
  });
}

for (const width of [1280, 320]) {
  test(`the portal drawing has room for its numbers at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    await expectReadableLabels(page, figure, 3);
    await figure.getByRole("switch", { name: "preserveTabOrder" }).uncheck();
    await expectReadableLabels(page, figure, 3);
  });
}
