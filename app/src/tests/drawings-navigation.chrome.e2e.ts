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
  expectHeard,
  expectSameHeight,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/navigation/";
const name = "The bar of the current link, enlarged";

for (const { colorScheme, edge, halfway } of [
  // The bar is 3px thick on a light page, and 2px on a dark one.
  { colorScheme: "light", edge: "2", halfway: "0.5" },
  { colorScheme: "dark", edge: "3", halfway: "1" },
] as const) {
  test(`the navigation drawing measures each place of the bar in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await gotoAndSettle(page, path);
    const figure = await showDrawing(page, name);
    const result = figure.getByRole("status");
    await expect(getLabels(figure)).toHaveText([edge]);
    await expect(result).toHaveText(
      `The bar covers the line of the navigation, and it stops ${edge}px before the link.`,
    );
    await figure.getByRole("radio", { name: "Halfway" }).check();
    await expect(getLabels(figure)).toHaveText([halfway, halfway]);
    await expect(result).toHaveText(
      `The bar is in the middle between the line and the link, with ${halfway}px on each side.`,
    );
    await figure.getByRole("radio", { name: "Inset" }).check();
    await expect(getLabels(figure)).toHaveText(["7", "7", "7", "7"]);
    await expect(result).toHaveText(
      "The bar is 7px from three sides of the link. The icon and the label move 7px to make room for it.",
    );
  });
}

test("the navigation drawing follows the current link", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  // The value is right below the bar.
  const value = getLabels(figure).first();
  for (const title of ["Files", "Tasks", "Team"]) {
    const link = figure.getByRole("button", { name: title });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect
      .poll(async () => {
        const linkBox = await link.boundingBox();
        const valueBox = await value.boundingBox();
        if (!linkBox || !valueBox) return null;
        const bottom = linkBox.y + linkBox.height;
        return Math.abs(valueBox.y + valueBox.height / 2 - bottom);
      })
      .toBeLessThan(12);
  }
});

for (const fontSize of [16, 20]) {
  test(`the values of the navigation drawing stay in view on a narrow screen with a font of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, name);
    for (const { place, count } of [
      { place: "Edge", count: 1 },
      { place: "Halfway", count: 2 },
      { place: "Inset", count: 4 },
    ]) {
      await figure.getByRole("radio", { name: place }).check();
      await expectReadableLabels(page, figure, count);
      // The enlarged text of the current link stays on its surface.
      const link = figure.getByRole("button", { name: "Team" });
      const linkBox = await link.boundingBox();
      const textBox = await link
        .getByText("Team", { exact: true })
        .evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const { left, right } = range.getBoundingClientRect();
          return { left, right };
        });
      if (!linkBox) throw new Error("The link doesn't show");
      expect(textBox.left).toBeGreaterThan(linkBox.x);
      expect(textBox.right).toBeGreaterThan(textBox.left);
      expect(textBox.right).toBeLessThan(linkBox.x + linkBox.width);
    }
  });
}

const heardName = "What a screen reader reads for four links";

test("the navigation drawing says what the browser gives for each link", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, heardName);
  const lines = [
    { name: "Files", description: [] },
    { name: "Inbox 3", description: [] },
    { name: "Buttons", description: ["24 examples"] },
    { name: "Settings", description: [] },
  ];
  const expectCurrent = async (current: string) => {
    for (const { name, description } of lines) {
      const link = figure.getByRole("link", { name });
      const row = figure
        .getByRole("listitem")
        .filter({ has: page.getByRole("link", { name }) });
      const states = name === current ? ["current page"] : [];
      await expectHeard(row, link, [name, "link", ...states, ...description]);
    }
    await expect(figure.locator("[aria-current=page]")).toHaveCount(1);
  };
  await expectCurrent("Files");
  const url = page.url();
  for (const { name } of lines.toReversed()) {
    await figure.getByRole("link", { name }).click();
    await expectCurrent(name);
  }
  // The links show a page, but they don't open one.
  expect(page.url()).toBe(url);
  // The drawing adds no landmark to the page.
  await expect(figure.getByRole("navigation")).toHaveCount(0);
});

for (const width of [1280, 320]) {
  test(`the links of the navigation drawing move nothing at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showHeardDrawing(page, heardName);
    for (const name of ["Inbox 3", "Buttons", "Settings", "Files"]) {
      const link = figure.getByRole("link", { name });
      await expectSameHeight(figure, () => link.click());
    }
  });
}
