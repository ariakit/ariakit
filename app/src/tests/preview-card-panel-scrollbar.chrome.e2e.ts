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
import { withoutPlus } from "#app/test-utils/plus.ts";
import {
  flushFrames,
  gotoAndHydrate,
  gotoAndSettle,
} from "#app/test-utils/preview.ts";
import {
  getBackButton,
  getCard,
  getCommand,
  openCode,
  routeAccess,
} from "./preview-card-panel.e2e-helper.ts";

// Headless Chrome hides every scrollbar without this.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

// The panel shows the command and the code in Code Block.
test.skip(...withoutPlus);

/** The scroll area of what the panel shows: its parts or the offer. */
function getPanel(card: Locator) {
  return card.locator("[data-panel-slide] > * > .ui-scroller");
}

/** The scrollbar over an area. It has no role, as the area scrolls itself. */
function getThumb(area: Locator) {
  return area
    .locator("xpath=..")
    .locator(":scope > .ui-scroller-thumb--vertical");
}

/** Expects that the content reaches the edges, also with the scrollbar. */
async function expectScrollbarOverContent(area: Locator) {
  // Even where the scrollbars of the system take room.
  await expect(area).toHaveCSS("scrollbar-width", "none");
  await area.hover();
  await expect(getThumb(area)).toBeVisible();
  const room = await area.evaluate((element) => {
    if (!(element instanceof HTMLElement)) return null;
    return element.offsetWidth - element.clientWidth;
  });
  expect(room).toBe(0);
}

test("the scrollbar of the panel goes over the content", async ({ page }) => {
  await routeAccess(page, "plus");
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Side Sheet");
  await openCode(card);
  await expectScrollbarOverContent(getPanel(card));
});

test("the scrollbar of the column of a wide card goes over the content", async ({
  page,
}) => {
  await routeAccess(page, "plus");
  // The column is taller than a card in a low window.
  await page.setViewportSize({ width: 1440, height: 400 });
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Settings with Section Navigation");
  await openCode(card);
  const heading = page.getByRole("heading", { name: "Ariakit MCP" });
  const column = getPanel(card)
    .locator(".ui-scroller")
    .filter({ has: heading });
  // In a narrow card, the column has no box, so it can't scroll.
  const overflow = await column.evaluate(
    (node) => node.scrollHeight - node.clientHeight,
  );
  expect(overflow).toBeGreaterThan(0);
  await expectScrollbarOverContent(column);
  // The scrollbar of the panel is at the same edge.
  const thumb = await getThumb(column).boundingBox();
  const panelThumb = await getThumb(getPanel(card)).boundingBox();
  if (!thumb || !panelThumb) throw new Error("The scrollbars are not visible");
  expect(thumb.x + thumb.width).toBeLessThanOrEqual(panelThumb.x);
});

test("the command in the row keeps no room for its hidden scrollbar", async ({
  page,
}) => {
  await routeAccess(page, "plus");
  // Only a command that is wider than its block would have a scrollbar.
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Side Sheet");
  // The code is under the row, which has the command then.
  await openCode(card);
  const command = getCommand(card);
  await expect(command).toHaveCSS("scrollbar-width", "none");
  // The style recipe finds the scrollbars of the system with an animation,
  // which starts some frames after the first paint. Nothing shows it.
  await flushFrames(page, 5);
  const overflow = await command.evaluate(
    (node) => node.scrollWidth - node.clientWidth,
  );
  expect(overflow).toBeGreaterThan(0);
  // Until the old label in the bar leaves, the bar also has this name.
  await expect(getBackButton(card)).toBeVisible();
  const button = card.getByRole("button", { name: "Copy prompt" });
  const buttonBox = await button.boundingBox();
  const commandBox = await command.locator("..").boundingBox();
  if (!buttonBox || !commandBox) throw new Error("The row is not visible");
  // The browser rounds the edges of each box, so the heights can differ by a
  // tiny fraction of a pixel.
  expect(commandBox.height).toBeCloseTo(buttonBox.height, 2);
});

test("the scrollbar of the offer goes over the content", async ({ page }) => {
  await routeAccess(page, "signedOut");
  // The offer is taller than a card in a small window.
  await page.setViewportSize({ width: 330, height: 900 });
  await gotoAndHydrate(page, "/react/previews/preview-card-plus/");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  // The panel loads first, so the wait uses the test budget.
  await page.getByRole("link", { name: "Get Ariakit Plus" }).waitFor();
  const card = page.getByRole("region", { name: "Wizard", exact: true });
  await expectScrollbarOverContent(getPanel(card));
});
