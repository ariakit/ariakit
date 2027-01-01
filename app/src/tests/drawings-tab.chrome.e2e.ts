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
import { getBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const url = "/react/components/tab/";
const name = "each key goes from a tab";
const tabs = ["Fruit", "Fish", "Bread", "Meat", "Tea"];
const keys = {
  Left: "ArrowLeft",
  Right: "ArrowRight",
  Home: "Home",
  End: "End",
};

/** Reads where the caption says that each key goes. */
async function getTargets(figure: Locator) {
  const caption = (await figure.getByRole("status").textContent()) ?? "";
  const targets = new Map<string, string>();
  for (const [, names = "", target = ""] of caption.matchAll(
    /((?:Left|Right|Home|End)(?: and (?:Left|Right|Home|End))*) (?:go(?:es)? )?to (\w+)/g,
  )) {
    for (const key of names.split(" and ")) {
      targets.set(key, target);
    }
  }
  return targets;
}

for (const disabled of [false, true]) {
  test(`the keys follow the tab drawing with disabled ${disabled}`, async ({
    page,
  }) => {
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    const caption = figure.getByRole("status");
    await figure.getByRole("switch", { name: "disabled" }).setChecked(disabled);
    for (const from of tabs) {
      const tab = figure.getByRole("tab", { name: from });
      await tab.focus();
      await expect(caption).toContainText(`From ${from},`);
      const targets = await getTargets(figure);
      expect(targets.size).toBeGreaterThan(2);
      for (const [key, code] of Object.entries(keys)) {
        await tab.focus();
        await page.keyboard.press(code);
        await expect(
          figure.getByRole("tab", { name: targets.get(key) ?? from }),
          `${key} from ${from}`,
        ).toBeFocused();
      }
    }
  });
}

test("the tab drawing says what the browser gives for each tab", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const expectHeard = async (tab: string, states: string[]) => {
    await expect
      .poll(async () => (await getHeard(figure))[1])
      .toEqual([tab, "tab", ...states, `${tabs.indexOf(tab) + 1} of 5`]);
    expect(await getBrowserHeard(page)).toEqual([tab, "tab", ...states]);
  };
  await figure.getByRole("tab", { name: "Bread" }).focus();
  await expectHeard("Bread", ["selected"]);
  expect((await getHeard(figure))[0]).toEqual(["Groceries", "tab list"]);
  expect(await getBrowserHeard(page, "[role=tablist]")).toEqual([
    "Groceries",
    "tab list",
  ]);
  // A disabled tab takes the focus, and the panel of the last tab stays.
  await figure.getByRole("switch", { name: "disabled" }).check();
  await figure.getByRole("tab", { name: "Bread" }).focus();
  await page.keyboard.press("ArrowRight");
  await expectHeard("Meat", ["unavailable"]);
  await expect(figure.getByRole("tabpanel", { name: "Bread" })).toBeVisible();
  // Without a label, the list has no name.
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await figure.getByRole("tab", { name: "Bread" }).focus();
  await expect
    .poll(async () => (await getHeard(figure))[0])
    .toEqual(["no name", "tab list"]);
  expect(await getBrowserHeard(page, "[role=tablist]")).toEqual([
    "no name",
    "tab list",
  ]);
  // The arrow of the Tab key goes to the panel.
  await page.keyboard.press("Tab");
  await expect(figure.getByRole("tabpanel", { name: "Bread" })).toBeFocused();
  await expect.poll(() => getHeard(figure)).toEqual([["Bread", "tab panel"]]);
  expect(await getBrowserHeard(page)).toEqual(["Bread", "tab panel"]);
});

for (const width of [1280, 320]) {
  test(`the tab drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    const list = figure.getByRole("tablist");
    const getHeight = () =>
      figure.evaluate((element) => element.getBoundingClientRect().height);
    const height = await getHeight();
    for (const [index, from] of tabs.entries()) {
      await figure.getByRole("tab", { name: from }).focus();
      await expect(figure.getByRole("status")).toContainText(`From ${from},`);
      // Each key has a label in the middle. Next to an end or at it, one label
      // has two keys, and the key of the end itself has none at the end.
      const count = { 0: 3, 1: 4, 2: 5, 3: 4, 4: 3 }[index] ?? 0;
      await expectReadableLabels(page, figure, count);
      expect(await getHeight()).toBe(height);
      // The label of the Tab key has no surface, so it can't cover the edge.
      const label = getLabels(figure).filter({ hasText: /^Tab$/ });
      const panel = figure.getByRole("tabpanel");
      const [labelBox, panelBox] = await Promise.all([
        label.boundingBox(),
        panel.boundingBox(),
      ]);
      if (!labelBox || !panelBox) throw new Error("The label has no panel");
      expect(labelBox.x).toBeGreaterThan(panelBox.x);
      expect(labelBox.x + labelBox.width).toBeLessThan(
        panelBox.x + panelBox.width,
      );
    }
    // The panel has one line less than a tab in its list.
    await page.keyboard.press("Tab");
    await expect.poll(() => getHeard(figure)).toHaveLength(1);
    expect(await getHeight()).toBe(height);
    // All the tabs are in view, so no arrow goes to a place without one.
    const overflow = await list.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
