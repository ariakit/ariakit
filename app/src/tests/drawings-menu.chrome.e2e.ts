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
  expectHeardLines,
  expectRoomInStates,
  getTargets,
  pressEscape,
  pressKey,
} from "./drawings-list-keys.e2e-helper.ts";
import { showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/menu/";
const name = "each key goes in a menu";

test("the keys of the menu button open the menu drawing where it says", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const caption = figure.getByRole("status");
  const button = figure.getByRole("button", { name: "Actions" });
  await expect(caption).toHaveText(
    "From the button, Enter, Space, and Down open the menu at Edit, and Up opens it at Report.",
  );
  const targets = { Enter: "Edit", Space: "Edit", Down: "Edit", Up: "Report" };
  for (const [key, target] of Object.entries(targets)) {
    await button.focus();
    await pressKey(page, key);
    const item = figure.getByRole("menuitem", { name: target });
    await expect(item, key).toBeFocused();
    await expect(caption).toContainText(`From ${target},`);
    await pressEscape(page, button);
  }
  // A click opens the menu without an active item.
  await button.click();
  await expect(figure.getByRole("menu")).toBeFocused();
  await expect(caption).toHaveText(
    "From the menu, Down goes to Edit and Up to Report.",
  );
  await pressKey(page, "Up");
  await expect(figure.getByRole("menuitem", { name: "Report" })).toBeFocused();
});

for (const accessible of [false, true]) {
  test(`the keys follow the menu drawing with accessibleWhenDisabled ${accessible}`, async ({
    page,
  }) => {
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    const caption = figure.getByRole("status");
    const button = figure.getByRole("button", { name: "Actions" });
    const menu = figure.getByRole("menu");
    await figure
      .getByRole("switch", { name: "accessibleWhenDisabled" })
      .setChecked(accessible);
    const items = ["Edit", "Share", "Copy", "Report"];
    if (accessible) {
      items.splice(3, 0, "Delete");
    }
    for (const from of items) {
      await button.focus();
      await page.keyboard.press("Enter");
      const item = figure.getByRole("menuitem", { name: from });
      await item.focus();
      await expect(caption).toContainText(`From ${from},`);
      const targets = await getTargets(figure);
      // An item at an end has one key less.
      const isEnd = from === "Edit" || from === "Report";
      expect(targets).toHaveLength(isEnd ? 2 : 3);
      for (const { key, target } of targets) {
        await item.focus();
        await pressKey(page, key);
        await expect(
          figure.getByRole("menuitem", { name: target }),
          `${key} from ${from}`,
        ).toBeFocused();
      }
      await item.focus();
      await page.keyboard.press("Enter");
      if (from === "Delete") {
        // Enter does nothing on a disabled item.
        await expect(caption).toContainText(/, and Escape to the button/);
        await expect(item).toBeFocused();
        await page.keyboard.press("Escape");
      } else {
        await expect(menu).toBeHidden();
      }
      await expect(button).toBeFocused();
      await expect(menu).toBeHidden();
    }
  });
}

test("the menu drawing reads what the browser gives to a screen reader", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const button = figure.locator("[aria-expanded]");
  const menu = figure.getByRole("menu");
  const getItem = (name: string) => figure.getByRole("menuitem", { name });
  const closed = ["button", "opens a menu", "collapsed"];
  await expectHeardLines(figure, [[button, ["Actions", ...closed]]]);
  await figure.getByRole("switch", { name: "accessibleWhenDisabled" }).check();
  await button.focus();
  await page.keyboard.press("Enter");
  await expectHeardLines(figure, [
    [menu, ["Actions", "menu"]],
    [getItem("Edit"), ["Edit", "menu item", "1 of 5"]],
  ]);
  for (let i = 0; i < 3; i++) {
    await pressKey(page, "Down");
  }
  await expectHeardLines(figure, [
    [menu, ["Actions", "menu"]],
    [getItem("Delete"), ["Delete", "menu item", "unavailable", "4 of 5"]],
  ]);
  await page.keyboard.press("Escape");
  // The menu gets its name from the button, so both lose it.
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await expectHeardLines(figure, [[button, ["no name", ...closed]]]);
  await button.focus();
  await pressKey(page, "Up");
  await expectHeardLines(figure, [
    [menu, ["no name", "menu"]],
    [getItem("Report"), ["Report", "menu item", "5 of 5"]],
  ]);
});

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the menu drawing has room for its labels at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    await expectRoomInStates(page, name, [
      { keys: [], labels: 4 },
      { keys: ["Enter"], labels: 4 },
      { keys: ["Enter", "Down"], labels: 5 },
      { keys: ["Enter", "Down", "Down"], labels: 5 },
      { keys: ["Up"], labels: 4 },
    ]);
  });
}
