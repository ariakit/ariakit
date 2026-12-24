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
import { gotoAndSettle } from "#app/test-utils/preview.ts";

/**
 * Reads, on each element of the page, the gallery values that the conditions of
 * the page's container queries name, and the registered gallery values that
 * inherit, by element and value.
 */
function readTileValues(page: Page) {
  return page.evaluate(() => {
    const names = new Set<string>();
    const collectNames = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSContainerRule) {
          for (const [name] of rule.conditionText.matchAll(/--tile-[\w-]+/g)) {
            names.add(name);
          }
        }
        if (
          rule instanceof CSSPropertyRule &&
          rule.inherits &&
          rule.name.startsWith("--tile-")
        ) {
          names.add(rule.name);
        }
        // A style rule with nested rules isn't a grouping rule in browsers.
        if (rule instanceof CSSGroupingRule || rule instanceof CSSStyleRule) {
          collectNames(rule.cssRules);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      collectNames(sheet.cssRules);
    }
    const entries: Array<[string, string]> = [];
    const elements = document.body.querySelectorAll("*");
    for (const [index, element] of elements.entries()) {
      const style = getComputedStyle(element);
      const label = `${index} ${element.localName}.${element.classList[0] ?? ""}`;
      for (const name of names) {
        entries.push([`${label} ${name}`, style.getPropertyValue(name)]);
      }
    }
    return Object.fromEntries(entries);
  });
}

/** Lists the keys whose values differ between two readings. */
function getChangedKeys(
  before: Record<string, string>,
  after: Record<string, string>,
) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => before[key] !== after[key]);
}

// WebKit resolves the style of every element inside an element where a custom
// property that a style query names changes. Measurements show the same where a
// registered custom property that inherits changes. When the body of main
// changed such a column count and wide flag, each toggle of the site navigation
// resolved all of it. With the navigation open, the gallery has 2 columns at
// 1700px, and 3 without it. The link shows the style query case.
// https://github.com/WebKit/WebKit/blob/3c5ae449825e18dafbb23316dcbea13e19e6cb2b/Source/WebCore/style/StyleTreeResolver.cpp#L316-L328
test("changes no gallery value that resolves a whole subtree in WebKit when the site navigation toggles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  const sidebar = page.getByRole("navigation", { name: "Site" });
  await expect(sidebar).toBeVisible();
  const getColumns = () =>
    page
      .locator(".preview-grid")
      .evaluate((grid) =>
        getComputedStyle(grid).gridTemplateColumns.split(" "),
      );
  await expect.poll(getColumns).toHaveLength(2);
  const open = await readTileValues(page);
  await toggle.click();
  await expect(sidebar).toBeHidden();
  await expect.poll(getColumns).toHaveLength(3);
  const closed = await readTileValues(page);
  expect(getChangedKeys(open, closed)).toEqual([]);
  await toggle.click();
  await expect(sidebar).toBeVisible();
  await expect.poll(getColumns).toHaveLength(2);
  const reopened = await readTileValues(page);
  expect(getChangedKeys(closed, reopened)).toEqual([]);
});
