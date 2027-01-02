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
import type { Locator } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  expectSameHeight,
  getBrowserHeard,
  getHeard,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectKeys,
  getKeyTargets,
  keyCodes,
} from "./drawings-keys.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/menubar/";
const name = "each key goes from a menubar item";
/** The items of the bar, each with the first item of its menu. */
const items = {
  File: "New tab",
  Edit: "Undo",
  View: "Zoom in",
  Tools: "Spelling",
  Help: null,
};

function getItem(figure: Locator, name: string) {
  return figure.getByRole("menuitem", { name, exact: true });
}

/** Finds a menu by its name, because the last one can still be closing. */
function getMenu(figure: Locator, name: string) {
  return figure.getByRole("menu", { name, exact: true });
}

test("the keys follow the menubar drawing in the bar", async ({ page }) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  for (const [from, menuItem] of Object.entries(items)) {
    const targets = await expectKeys({
      page,
      figure,
      from,
      keys: ["Left", "Right", "Home", "End"],
      getItem: (name) => getItem(figure, name),
    });
    await getItem(figure, from).focus();
    await page.keyboard.press("ArrowDown");
    if (menuItem) {
      expect(targets.get("Down")).toBe("its menu");
      await expect(getItem(figure, menuItem)).toBeFocused();
      await page.keyboard.press("Escape");
    } else {
      expect(targets.has("Down")).toBe(false);
    }
    await expect(getItem(figure, from)).toBeFocused();
    await expect(figure.getByRole("menu")).toHaveCount(0);
  }
});

test("the keys follow the menubar drawing in a menu", async ({ page }) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  for (const [from, menuItem] of Object.entries(items)) {
    if (!menuItem) continue;
    for (const key of ["Left", "Right", "Escape"] as const) {
      await getItem(figure, from).focus();
      await page.keyboard.press("ArrowDown");
      await expect(figure.getByRole("status")).toContainText(
        `From ${menuItem},`,
      );
      const targets = await getKeyTargets(figure);
      expect(Array.from(targets.keys())).toEqual(["Left", "Right", "Escape"]);
      expect(targets.get("Escape")).toBe(from);
      await page.keyboard.press(keyCodes[key]);
      await expect(
        getItem(figure, targets.get(key) ?? ""),
        `${key} from ${menuItem}`,
      ).toBeFocused();
      // The menu of the next item is open then, except after Escape.
      await page.keyboard.press("Escape");
      await expect(figure.getByRole("menu")).toHaveCount(0);
    }
  }
});

test("the keys follow the menubar drawing after a click", async ({ page }) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const caption = figure.getByRole("status");
  const clickItem = async () => {
    // Right after Escape, a menu that opens again can close by itself.
    await expect(figure.getByRole("menu")).toHaveCount(0);
    await getItem(figure, "Edit").click();
    await expect(getMenu(figure, "Edit")).toBeFocused();
    await expect(caption).toHaveText(
      "From the Edit menu, Left goes to File, Right to View, and Escape to Edit.",
    );
  };
  await clickItem();
  await page.keyboard.press("ArrowDown");
  await expect(getItem(figure, "Undo")).toBeFocused();
  await page.keyboard.press("Escape");
  await clickItem();
  await page.keyboard.press("Escape");
  await expect(getItem(figure, "Edit")).toBeFocused();
  await clickItem();
  await page.keyboard.press("ArrowLeft");
  await expect(getItem(figure, "File")).toBeFocused();
  await page.keyboard.press("Escape");
  await clickItem();
  await page.keyboard.press("ArrowRight");
  await expect(getItem(figure, "View")).toBeFocused();
});

test("the menubar drawing says what the browser gives for each item", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const expectHeard = async (
    around: string[],
    item: string[],
    position?: string,
  ) => {
    await expect
      .poll(() => getHeard(figure))
      .toEqual([around, position ? [...item, position] : item]);
    expect(await getBrowserHeard(page)).toEqual(item);
    const role = around[1] === "menu" ? "menu" : "menubar";
    expect(await getBrowserHeard(page, `[role=${role}]`)).toEqual(around);
  };
  const bar = ["Editor", "menu bar"];
  await getItem(figure, "Help").focus();
  await expectHeard(bar, ["Help", "menu item"], "5 of 5");
  await getItem(figure, "View").focus();
  await expectHeard(
    bar,
    ["View", "menu item", "opens a menu", "collapsed"],
    "3 of 5",
  );
  await page.keyboard.press("ArrowDown");
  await expectHeard(["View", "menu"], ["Zoom in", "menu item"], "1 of 2");
  await page.keyboard.press("ArrowDown");
  await expectHeard(["View", "menu"], ["Zoom out", "menu item"], "2 of 2");
  await page.keyboard.press("ArrowRight");
  await expectHeard(
    bar,
    ["Tools", "menu item", "opens a menu", "expanded"],
    "4 of 5",
  );
  await page.keyboard.press("Escape");
  // After a click, the focus is on the menu itself.
  await getItem(figure, "Edit").click();
  await expect(getMenu(figure, "Edit")).toBeFocused();
  await expectHeard(bar, ["Edit", "menu"]);
  await page.keyboard.press("Escape");
  // Without a label, the bar has no name.
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await getItem(figure, "Help").focus();
  await expectHeard(["no name", "menu bar"], ["Help", "menu item"], "5 of 5");
});

for (const width of [1280, 320]) {
  test(`the menubar drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    // Next to an end or at it, one label has two keys, and the key of the end
    // itself has none at the end. Help has no menu, so it has no Down.
    const counts = [3, 4, 5, 4, 2];
    for (const [index, [from, menuItem]] of Object.entries(items).entries()) {
      await expectSameHeight(figure, () => getItem(figure, from).focus());
      await expect(figure.getByRole("status")).toContainText(`From ${from},`);
      await expectReadableLabels(page, figure, counts[index] ?? 0);
      if (!menuItem) continue;
      await expectSameHeight(figure, () => page.keyboard.press("ArrowDown"));
      await expect(figure.getByRole("status")).toContainText(
        `From ${menuItem},`,
      );
      await expectReadableLabels(page, figure, 3);
      // The stage cuts off what goes over its edges.
      const menuBox = await getMenu(figure, from).boundingBox();
      const stageBox = await figure
        .locator("[data-drawing-box] > *")
        .first()
        .boundingBox();
      if (!menuBox || !stageBox) throw new Error("The menu has no stage");
      expect(menuBox.x).toBeGreaterThan(stageBox.x);
      expect(menuBox.x + menuBox.width).toBeLessThan(
        stageBox.x + stageBox.width,
      );
      expect(menuBox.y + menuBox.height).toBeLessThan(
        stageBox.y + stageBox.height,
      );
      await page.keyboard.press("Escape");
    }
  });
}
