/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/hovercard/";
const name = "keeps a hovercard open";

async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("The element has no box");
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

interface MoveParams {
  page: Page;
  link: Locator;
  card: Locator;
  to: "card" | "side";
}

/** Moves the mouse from the link to the card, or to the side of both. */
async function moveFromLink({ page, link, card, to }: MoveParams) {
  const linkBox = await getBox(link);
  const cardBox = await getBox(card);
  await page.mouse.move(linkBox.right - 4, linkBox.y + linkBox.height / 2);
  if (to === "side") {
    const x = Math.max(linkBox.right, cardBox.right) + 20;
    await page.mouse.move(x, linkBox.y + 4, { steps: 8 });
    return;
  }
  const y = cardBox.y + cardBox.height / 2;
  await page.mouse.move(linkBox.right - 30, y, { steps: 8 });
}

// The drawing has its own copy of the rules for a mouse on the link, on the
// card, and next to both, so this test does the same with the hovercard at the
// top of the page. The shape of the area comes from the component.
test("the hovercard drawing follows the mouse as a hovercard does", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const caption = figure.getByRole("status");
  const drawn = {
    page,
    link: figure.getByText("Kai Tanaka"),
    card: figure.getByRole("dialog", { name: "Kai Tanaka" }),
  };
  await moveFromLink({ ...drawn, to: "card" });
  await expect(caption).toContainText("stays open while the mouse is on it");
  await moveFromLink({ ...drawn, to: "side" });
  await expect(caption).toContainText("closes after 500ms");
  // The mouse is on its way, and the card isn't under it yet.
  const linkBox = await getBox(drawn.link);
  const cardBox = await getBox(drawn.card);
  const x = linkBox.x + linkBox.width / 2;
  await page.mouse.move(x, linkBox.y + linkBox.height / 2);
  await expect(caption).toContainText("on the link for 500ms");
  await page.mouse.move(x, (linkBox.bottom + cardBox.y) / 2, { steps: 4 });
  await expect(caption).toContainText("on its way to the card");

  // The next section has the same link in a paragraph.
  const link = page.getByRole("link", { name: "@ariakit.com" }).first();
  const card = page.getByRole("dialog", { name: "Ariakit" });
  await link.scrollIntoViewIfNeeded();
  await link.hover();
  await expect(card).toBeVisible();
  await moveFromLink({ page, link, card, to: "card" });
  // The mouse is on the card, so nothing closes it. A hovercard closes 500ms
  // after the mouse leaves, and no state of the page shows that this time is
  // over.
  await page.waitForTimeout(700);
  await expect(card).toHaveAttribute("data-open");
  await moveFromLink({ page, link, card, to: "side" });
  await expect(card).toBeHidden();
});

test("the sliders of the hovercard drawing move its mouse", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const caption = figure.getByRole("status");
  const across = figure.getByRole("slider", { name: "Mouse across" });
  const down = figure.getByRole("slider", { name: "Mouse down" });
  await expect(caption).toContainText("on its way to the card");
  await down.fill("60");
  await expect(caption).toContainText("stays open while the mouse is on it");
  await down.fill("30");
  await expect(caption).toContainText("goes another way");
  await across.fill("56");
  await down.fill("15");
  await expect(caption).toContainText("on the link");
});

for (const width of [1280, 320]) {
  test(`the hovercard drawing has room for its label at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    await expectReadableLabels(page, figure, 1);
    for (const value of ["0", "100"]) {
      await figure.getByRole("slider", { name: "Mouse across" }).fill(value);
      await expect(figure.getByRole("status")).toContainText("another way");
      await expectReadableLabels(page, figure, 1);
    }
  });
}
