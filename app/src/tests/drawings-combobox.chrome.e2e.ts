/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { expectSameHeightWithoutHeard } from "./drawings-heard-room.e2e-helper.ts";
import {
  expectBrowserHeard,
  getBrowserHeard,
  getHeard,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectHeardLines,
  expectRoomInStates,
  getTargets,
  pressKey,
} from "./drawings-list-keys.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/combobox/";

test("the combobox focus drawing follows the focus", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Where the focus is");
  const input = figure.getByRole("combobox", { name: "People" });
  const getPart = (name: string) =>
    figure.getByRole("button", { name: new RegExp(`^${name}`) });
  await getPart("Option").click();
  await expect(figure.getByText("active option")).toBeVisible();
  // The parts only show where the focus goes. They don't take it.
  await expect(input).not.toBeFocused();

  await input.click();
  await page.keyboard.press("ArrowDown");
  await expect(getPart("Option")).toHaveAttribute("aria-pressed", "true");
  await expect(input).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(getPart("Tag")).toHaveAttribute("aria-pressed", "true");
  await expect(figure.getByRole("option", { name: "Omar" })).toBeFocused();
  // Up does nothing on the first tag, so the mark stays there too.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(figure.getByRole("option", { name: "Maya" })).toBeFocused();
  await expect(getPart("Tag")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("t");
  await expect(getPart("Input")).toHaveAttribute("aria-pressed", "true");
  await expect(input).toBeFocused();
});

test("the parts of the combobox focus drawing have the color of their marks", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Where the focus is");
  const marks = figure.locator("svg rect[class*=stroke-]");
  const getStyle = (locator: Locator, property: string) =>
    locator.evaluate(
      (element, property) =>
        getComputedStyle(element).getPropertyValue(property),
      property,
    );
  for (const { name, count } of [
    { name: "Input", count: 1 },
    { name: "Option", count: 2 },
    { name: "Tag", count: 1 },
    { name: "Remove", count: 2 },
  ]) {
    const part = figure.getByRole("button", { name: new RegExp(`^${name}`) });
    const dot = part.locator("[aria-hidden]");
    const color = await getStyle(dot, "border-color");
    await part.click();
    await expect(part).toHaveAttribute("aria-pressed", "true");
    // The mark of the focus comes first, and the one of the part is the last.
    await expect(marks).toHaveCount(count);
    await expect(marks.last()).toHaveCSS("stroke", color);
    await expect(dot).toHaveCSS("background-color", color);
  }
  // The selected part, one under the pointer, and the others look different.
  const input = figure.getByRole("button", { name: /^Input/ });
  await input.hover();
  const surfaces = await Promise.all(
    [/^Remove/, /^Input/, /^Option/].map((name) =>
      getStyle(figure.getByRole("button", { name }), "background-color"),
    ),
  );
  expect(new Set(surfaces).size).toBe(3);
});

// The drawing is a picture of a combobox, so this compares it with a real one.
test("the combobox completion drawing completes like the example", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  // Another example on the page also has a field with this name.
  const to = page
    .getByRole("region", { name: "Flight" })
    .getByRole("combobox", { name: "To", exact: true });
  const getSelection = () =>
    to.evaluate((element) => {
      if (!(element instanceof HTMLInputElement)) return null;
      const { value, selectionStart, selectionEnd } = element;
      return value.slice(selectionStart ?? 0, selectionEnd ?? 0);
    });
  await to.fill("");
  await to.pressSequentially("to");
  await expect.poll(getSelection).toBe("kyo");
  await to.fill("");
  await to.pressSequentially("hn");
  await expect(to).toHaveValue("hn");

  const figure = await showDrawing(page, "What a person types");
  await expect(figure.locator("[data-typed]")).toHaveText("To");
  await expect(figure.locator("[data-completed]")).toHaveText("kyo");
  await figure.getByRole("radio", { name: "Type a code" }).check();
  await expect(figure.locator("[data-typed]")).toHaveText("HN");
  await expect(figure.locator("[data-completed]")).toHaveCount(0);
  await expect(figure.getByRole("status")).toContainText(
    "“Tokyo” doesn’t start with “HN”",
  );
});

test("the combobox drawings keep their values in view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const focus = await showDrawing(page, "Where the focus is");
  for (const [part, count] of [
    ["Input", 1],
    ["Option", 2],
    ["Tag", 1],
    ["Remove", 2],
  ] as const) {
    await focus.getByRole("button", { name: new RegExp(`^${part}`) }).click();
    await expectReadableLabels(page, focus, count);
  }
  const completion = await showDrawing(page, "What a person types");
  await expectReadableLabels(page, completion, 2);
  await completion.getByRole("slider", { name: "Letters typed" }).press("End");
  await expectReadableLabels(page, completion, 1);
  const corner = await showDrawing(page, "The corner of the popup");
  const padding = corner.getByRole("slider", { name: "Padding of the popup" });
  await expect(corner.getByRole("status")).toHaveText(
    "8px option + 4px around it = 12px popup",
  );
  await expectReadableLabels(page, corner, 2);
  await padding.press("End");
  await expect(corner.getByRole("status")).toHaveText(
    "8px option + 12px around it = 20px popup",
  );
  await expectReadableLabels(page, corner, 2);
});

const componentPath = "/react/components/combobox/";
const keysName = "each key goes in a combobox";

test("the keys follow the combobox drawing", async ({ page }) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const caption = figure.getByRole("status");
  const input = figure.getByRole("combobox", { name: "Fruit" });
  const list = figure.getByRole("listbox");
  const activeOption = figure.locator("[role=option][data-active-item]");
  const options = ["Apple", "Banana", "Grape", "Mango", "Orange"];
  const goTo = async (name: string) => {
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await pressKey(page, "Down");
    await expect(list).toBeVisible();
    // The text for the closed list also starts with "From the input,".
    await expect(caption).not.toContainText("open the list");
    for (let i = 0; i <= options.indexOf(name); i++) {
      await pressKey(page, "Down");
    }
  };
  await input.focus();
  for (const key of ["Down", "Up", "a"]) {
    await pressKey(page, key);
    await expect(list, key).toBeVisible();
    await expect(activeOption).toHaveCount(0);
    await expect(caption).toContainText("From the input, Down goes to Apple");
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
  }
  await expect(input).toHaveValue("a");
  for (const from of ["the input", ...options]) {
    await goTo(from);
    await expect(caption).toContainText(`From ${from},`);
    const targets = await getTargets(figure);
    expect(targets).toHaveLength(2);
    for (const { key, target } of targets) {
      await goTo(from);
      await expect(caption).toContainText(`From ${from},`);
      await pressKey(page, key);
      await expect(caption, `${key} from ${from}`).toContainText(
        `From ${target},`,
      );
      if (target === "the input") {
        await expect(activeOption).toHaveCount(0);
      } else {
        await expect(activeOption).toHaveText(target);
      }
      await expect(input).toBeFocused();
    }
  }
  await goTo("Grape");
  await expect(activeOption).toHaveText("Grape");
  await expect(caption).toContainText(
    "Enter puts Grape in the input, and Escape only closes the list.",
  );
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(input).toHaveValue("a");
  await goTo("Grape");
  await expect(activeOption).toHaveText("Grape");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("Grape");
  await expect(input).toBeFocused();
  await expect(list).toBeHidden();
});

test("the combobox drawing reads what the browser gives to a screen reader", async ({
  page,
}) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const input = figure.getByRole("combobox");
  const banana = figure.getByRole("option", { name: "Banana" });
  const label = figure.getByRole("switch", { name: "ComboboxLabel" });
  for (const name of ["Fruit", "no name"]) {
    await label.setChecked(name === "Fruit");
    await input.fill("");
    await page.keyboard.press("Escape");
    // The placeholder isn't a name.
    await expectHeardLines(figure, [
      [input, [name, "combo box", "Search", "collapsed"]],
    ]);
    for (let i = 0; i < 3; i++) {
      await pressKey(page, "Down");
    }
    const expanded = [name, "combo box", "Search", "expanded"];
    await expect
      .poll(() => getHeard(figure))
      .toEqual([expanded, ["Banana", "option", "2 of 5"]]);
    await expectBrowserHeard(input, expanded);
    // Without `aria-selected`, Chrome also says that the active option is
    // selected, but it isn't the value of the combobox.
    expect(await getBrowserHeard(banana)).toEqual([
      "Banana",
      "option",
      "selected",
    ]);
    await page.keyboard.press("Enter");
    await expectHeardLines(figure, [
      [input, [name, "combo box", "Banana", "collapsed"]],
    ]);
  }
});

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the combobox keys drawing has room for its labels at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, componentPath);
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    await expectRoomInStates(page, keysName, [
      { keys: [], labels: 2 },
      { keys: ["Down"], labels: 2 },
      { keys: ["Down", "Down"], labels: 4 },
      { keys: ["Down", "Down", "Down"], labels: 4 },
      { keys: ["Down", "Up"], labels: 4 },
    ]);
  });
}

test("the combobox keys drawing keeps its height after a pick", async ({
  page,
}) => {
  // At this width, the line of the input only wraps with a picked option.
  await page.setViewportSize({ width: 393, height: 900 });
  await gotoAndSettle(page, componentPath);
  await page.addStyleTag({ content: "html { font-size: 20px !important }" });
  const figure = await showDrawing(page, keysName);
  const input = figure.getByRole("combobox");
  await figure.getByRole("switch").first().uncheck();
  await input.focus();
  for (const key of ["Down", "Down", "Down", "Enter"]) {
    await pressKey(page, key);
  }
  await expect(input).toHaveValue("Banana");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect
    .poll(async () => (await getHeard(figure)).flat())
    .toEqual(expect.arrayContaining(["Banana", "collapsed"]));
  await expectSameHeightWithoutHeard(figure);
  await pressKey(page, "Down");
  await pressKey(page, "Down");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect
    .poll(async () => (await getHeard(figure)).flat())
    .toEqual(expect.arrayContaining(["Banana", "expanded", "option"]));
  await expectSameHeightWithoutHeard(figure);
});
