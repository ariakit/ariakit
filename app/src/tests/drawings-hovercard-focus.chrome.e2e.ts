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
import { getBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { expectArrows, getHeight } from "./drawings-popup-focus.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/hovercard/";

async function showHovercardDrawing(page: Page) {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, "when a hovercard opens");
  const card = figure.locator("[role=dialog]");
  return {
    figure,
    card,
    caption: figure.getByRole("status"),
    link: figure.getByRole("link", { name: "@ariakit.com" }),
    button: figure.locator("button[aria-haspopup]"),
    // The place of the button, which has no size of its own out of sight.
    place: figure.locator("[data-part=button]"),
    cardLink: card.locator("a"),
  };
}

test("the keys follow the hovercard drawing", async ({ page }) => {
  const { figure, card, link, button, place, cardLink } =
    await showHovercardDrawing(page);
  await expect(page.locator("body")).toBeFocused();
  // The button is out of sight until the link has the focus, and the arrow goes
  // to its place.
  await expect.poll(async () => (await button.boundingBox())?.width).toBe(1);
  await expectArrows(figure, link, { Tab: place });
  for (const key of ["Enter", "Space"]) {
    await link.focus();
    await expectArrows(figure, link, { Tab: place });
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();
    await expectArrows(figure, button, { Enter: cardLink });
    await page.keyboard.press(key);
    await expect(cardLink).toBeFocused();
    await expectArrows(figure, cardLink, { Escape: link });
    await page.keyboard.press("Escape");
    await expect(link).toBeFocused();
    await expect(card).not.toHaveAttribute("data-open");
  }
});

test("the focus stays on the button of the open hovercard drawing", async ({
  page,
}) => {
  const { figure, card, caption, link, button, cardLink } =
    await showHovercardDrawing(page);
  await link.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(cardLink).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(button).toBeFocused();
  await expect(card).toHaveAttribute("data-open");
  await expect(caption).toContainText("the focus stays on the button");
  await expectArrows(figure, button, {});
  await page.keyboard.press("Escape");
  await expect(card).not.toHaveAttribute("data-open");
  await expect(button).toBeFocused();
});

test("the hovercard drawing shows the button for its switch", async ({
  page,
}) => {
  const { figure, caption, link, place, cardLink } =
    await showHovercardDrawing(page);
  const label = figure.getByRole("switch", { name: "aria-label" });
  const states = ["button", "opens a dialog", "collapsed"];
  await label.uncheck();
  await expect.poll(() => getHeard(figure)).toEqual([["no name", ...states]]);
  await expect(caption).toContainText("has no name");
  await expectArrows(figure, place, { Enter: cardLink });
  await label.check();
  await expect
    .poll(() => getHeard(figure))
    .toEqual([["More details about Ariakit", ...states]]);
  // Then the mouse opens it from the link.
  await link.hover();
  await expect(caption).toContainText("the focus stays where it is");
});

test("the focus stays when the mouse opens the hovercard drawing", async ({
  page,
}) => {
  const { card, caption, link } = await showHovercardDrawing(page);
  await link.focus();
  await link.hover();
  await expect(card).toHaveAttribute("data-open");
  await expect(link).toBeFocused();
  await expect(caption).toContainText("the focus stays where it is");
  await page.keyboard.press("Escape");
  await expect(card).not.toHaveAttribute("data-open");
  await expect(link).toBeFocused();
});

test("the hovercard drawing says what the browser gives", async ({ page }) => {
  const { figure, link, cardLink } = await showHovercardDrawing(page);
  await link.focus();
  const expectHeard = async (heard: string[][]) => {
    await expect.poll(() => getHeard(figure)).toEqual(heard);
    expect(await getBrowserHeard(page)).toEqual(heard.at(-1));
  };
  await expectHeard([["@ariakit.com", "link"]]);
  await page.keyboard.press("Tab");
  await expectHeard([
    ["More details about Ariakit", "button", "opens a dialog", "collapsed"],
  ]);
  await page.keyboard.press("Enter");
  await expect(cardLink).toBeFocused();
  const card = ["Ariakit", "dialog", "Accessible components"];
  await expectHeard([card, ["View on GitHub", "link"]]);
  expect(await getBrowserHeard(page, "[role=dialog]")).toEqual(card);
  await page.keyboard.press("Escape");
  // Without a label, the button has no name.
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await link.focus();
  await page.keyboard.press("Tab");
  await expectHeard([["no name", "button", "opens a dialog", "collapsed"]]);
});

for (const width of [1280, 320]) {
  test(`the hovercard drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { figure, link, cardLink } = await showHovercardDrawing(page);
    await link.focus();
    await expectReadableLabels(page, figure, 1);
    const height = await getHeight(figure);
    for (const key of ["Tab", "Enter"]) {
      await page.keyboard.press(key);
      await expectReadableLabels(page, figure, 1);
      expect(await getHeight(figure)).toBe(height);
    }
    await expect(cardLink).toBeFocused();
  });
}
