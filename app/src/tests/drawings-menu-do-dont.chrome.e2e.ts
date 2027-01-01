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

const path = "/react/components/menu/";
const mainAction = "A message with a Reply button";

testDoDontFit(path, {
  [mainAction]: {
    do: "Give the most used action its own button.",
    dont: "Put every action in the menu.",
  },
});

test("Reply has its own button, or only a place in the menu", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, mainAction);
  const rest = ["Forward", "Mark as unread", "Archive"];
  for (const [scene, buttons, items] of [
    [good, 2, rest],
    [bad, 1, ["Reply", ...rest]],
  ] as const) {
    await expect(scene.getByRole("button")).toHaveCount(buttons);
    await expect(scene.getByRole("button", { name: "Reply" })).toHaveCount(
      buttons - 1,
    );
    const more = scene.getByRole("button", { name: "More actions" });
    await more.click();
    // The menu is at the end of the page, so the box of the drawing doesn't cut
    // it off.
    const menu = page.getByRole("menu", { name: "More actions" });
    await expect(menu.getByRole("menuitem")).toHaveText([...items]);
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();
  }
});
