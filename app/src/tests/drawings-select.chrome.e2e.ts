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
  expectListInPlace,
  expectRoomInStates,
  getTargets,
  pressKey,
} from "./drawings-list-keys.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/select/";

test("the select drawing tells when the options leave the edge of the value", async ({
  page,
}) => {
  // The narrowest screen, where a label has the least room.
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Where the value and the options");
  const status = figure.getByRole("status");
  const icon = figure.getByLabel("Icon in the button");
  const before = figure.getByRole("radio", { name: "Check before" });

  await expect(status).toContainText("the checkmark is below the chevron");
  await expectReadableLabels(page, figure, 2);

  await icon.check();
  await expect(status).toContainText("The icon moves the value");
  await expectReadableLabels(page, figure, 3);

  await before.check();
  await expect(status).toContainText("the checkmark is below the icon");
  await expectReadableLabels(page, figure, 1);

  await icon.uncheck();
  await expect(status).toContainText("The checkmark moves the options");
  await expectReadableLabels(page, figure, 2);
});

test("the select drawing keeps the width of the popup with a sizer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The width of the button");
  const status = figure.getByRole("status");
  const sizer = figure.getByLabel("Sizer");
  const choose = (name: string) => figure.getByRole("radio", { name }).check();
  /** Reads how far the options moved, which is the last number of the text. */
  const getDistance = async () =>
    Number((await status.textContent())?.match(/moved (\d+)px/)?.[1] ?? 0);

  await expect(status).toContainText("the popup stays as it is");
  await expectReadableLabels(page, figure, 2);
  await choose("None");
  await expect(status).toContainText("the longest text");
  await expectReadableLabels(page, figure, 2);

  await sizer.uncheck();
  await expect(status).toContainText("the longest text");
  await choose("Two");
  await expect(status).toContainText("the popup followed it");
  const distance = await getDistance();
  await choose("Easy");
  // This text is much shorter, so the popup moves further.
  await expect.poll(getDistance).toBeGreaterThan(distance);
  await expectReadableLabels(page, figure, 2);
});

test("the select drawing lines up the search field with the options", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The search field");
  const status = figure.getByRole("status");
  await expect(status).toContainText("starts where the options start");
  await expectReadableLabels(page, figure, 1);
  await figure.getByLabel("Frame around the field").uncheck();
  await expect(status).toContainText("starts 4px before the options");
  await expectReadableLabels(page, figure, 2);
});

const componentPath = "/react/components/select/";
const keysName = "each key goes in a select";

test("the keys follow the closed select drawing", async ({ page }) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const caption = figure.getByRole("status");
  const select = figure.getByRole("combobox", { name: "Fruit" });
  const activeOption = figure.locator("[role=option][data-active-item]");
  await expect(caption).toHaveText(
    "From the button, Enter, Space, Down, and Up open the list at Banana. M picks Mango and keeps the list closed.",
  );
  for (const key of ["Enter", "Space", "Down", "Up"]) {
    await select.focus();
    await pressKey(page, key);
    await expect(figure.getByRole("listbox")).toBeVisible();
    await expect(activeOption, key).toHaveText("Banana");
    await page.keyboard.press("Escape");
    await expect(figure.getByRole("listbox")).toBeHidden();
  }
  await page.keyboard.press("m");
  await expect(select).toHaveText("Mango");
  await expect(select).toHaveAttribute("aria-expanded", "false");
  await expect(caption).toContainText("open the list at Mango. O picks Orange");
});

test("the keys follow the open select drawing", async ({ page }) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const caption = figure.getByRole("status");
  const select = figure.getByRole("combobox", { name: "Fruit" });
  const activeOption = figure.locator("[role=option][data-active-item]");
  const options = ["Apple", "Banana", "Mango", "Orange"];
  const goTo = async (name: string) => {
    await page.keyboard.press("Home");
    for (let i = 0; i < options.indexOf(name); i++) {
      await pressKey(page, "Down");
    }
    await expect(activeOption).toHaveText(name);
    await expect(caption).toContainText(`From ${name},`);
  };
  await select.focus();
  for (const from of options) {
    await page.keyboard.press("Enter");
    await goTo(from);
    const targets = await getTargets(figure);
    // An option at an end has one key less.
    const isEnd = from === "Apple" || from === "Orange";
    expect(targets).toHaveLength(isEnd ? 2 : 3);
    for (const { key, target } of targets) {
      await goTo(from);
      await pressKey(page, key);
      await expect(activeOption, `${key} from ${from}`).toHaveText(target);
    }
    await goTo(from);
    await page.keyboard.press("Escape");
    await expect(select).toHaveText("Banana");
    await expect(select).toHaveAttribute("aria-expanded", "false");
  }
  await page.keyboard.press("Enter");
  await goTo("Orange");
  await expect(caption).toContainText(
    "Enter picks Orange, and Escape keeps Banana.",
  );
  await page.keyboard.press("Enter");
  await expect(select).toHaveText("Orange");
  await expect(select).toHaveAttribute("aria-expanded", "false");
});

test("the select drawing shows the keys after the pointer leaves the list", async ({
  page,
}) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const caption = figure.getByRole("status");
  const select = figure.getByRole("combobox", { name: "Fruit" });
  const activeOption = figure.locator("[role=option][data-active-item]");
  const targets = { Down: "Apple", Up: "Orange" };
  for (const [key, target] of Object.entries(targets)) {
    await select.click();
    await expectListInPlace(figure);
    await figure.getByRole("option", { name: "Mango" }).hover();
    await expect(activeOption).toHaveText("Mango");
    // After a scroll, a pointer that only jumps away doesn't count as moving.
    const box = await caption.boundingBox();
    await page.mouse.move(box?.x ?? 0, box?.y ?? 0, { steps: 20 });
    await expect(activeOption).toHaveCount(0);
    await expect(caption).toHaveText(
      "From the button, Down goes to Apple and Up to Orange. Enter and Escape keep Banana.",
    );
    await expectHeardLines(figure, [
      [select, ["Fruit", "combo box", "Banana", "expanded"]],
    ]);
    await pressKey(page, key);
    await expect(activeOption, key).toHaveText(target);
    await page.keyboard.press("Escape");
    await expect(select).toHaveText("Banana");
  }
});

test("the select drawing reads what the browser gives to a screen reader", async ({
  page,
}) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const select = figure.getByRole("combobox");
  const list = figure.getByRole("listbox");
  const getOption = (name: string) => figure.getByRole("option", { name });
  const label = figure.getByRole("switch", { name: "ComboboxSelectLabel" });
  for (const name of ["Fruit", "no name"]) {
    await label.setChecked(name === "Fruit");
    await expectHeardLines(figure, [
      [select, [name, "combo box", "Banana", "collapsed"]],
    ]);
    await select.focus();
    await page.keyboard.press("Enter");
    await expectHeardLines(figure, [
      [list, [name, "list box"]],
      [getOption("Banana"), ["Banana", "option", "selected", "2 of 5"]],
    ]);
    await pressKey(page, "Down");
    await expectHeardLines(figure, [
      [list, [name, "list box"]],
      [getOption("Mango"), ["Mango", "option", "4 of 5"]],
    ]);
    await page.keyboard.press("Escape");
  }
});

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the select keys drawing has room for its labels at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, componentPath);
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    await expectRoomInStates(page, keysName, [
      { keys: [], labels: 5 },
      { keys: ["Enter"], labels: 5 },
      { keys: ["Enter", "Home"], labels: 4 },
      { keys: ["Enter", "Down"], labels: 5 },
      { keys: ["Enter", "End"], labels: 4 },
    ]);
  });
}
