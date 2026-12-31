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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  getBackButton,
  getCard,
  getCode,
  getPanelCode,
  getCodeButton,
  getCommand,
  getCommandPart,
  openCode,
  routeAccess,
} from "./preview-card-panel.e2e-helper.ts";
import { hasBrandEdge } from "./preview-cards.e2e-helper.ts";

/** The places of the buttons in the bar of a card, from the card. */
async function getBarPlaces(card: Locator) {
  const cardBox = await card.boundingBox();
  const buttons = [
    card.getByRole("button", { name: /^(Copy prompt|Show preview)$/ }).first(),
    getCodeButton(card),
    card.getByRole("button", { name: "Reload preview" }),
    card.getByRole("link", { name: "Open preview in a new tab" }),
  ];
  const boxes = await Promise.all(buttons.map((item) => item.boundingBox()));
  return boxes.map((box) => {
    if (!box || !cardBox) return null;
    const { width, height } = box;
    return { x: box.x - cardBox.x, y: box.y - cardBox.y, width, height };
  });
}

// The panel shows the command and the code in Code Block.
test.skip(...withoutPlus);

// These tests are about what a person with Ariakit Plus sees.
test.beforeEach(({ page }) => routeAccess(page, "plus"));

// These tests use galleries with inline previews instead of iframe-heavy pages
// such as Dialog. Playwright runs Safari without an HTTP cache, so each iframe
// downloads shared styles and scripts again and pushes tests past the timeout.

test("the panel covers the preview, which keeps its state and its place", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/checkbox/");
  const card = await getCard(page, "Checkbox");
  const nextCard = page.locator("section:has([data-preview-card])").nth(1);
  const checkbox = card.getByRole("checkbox").first();
  const checked = await checkbox.isChecked();
  await checkbox.click();
  await expect(checkbox).toBeChecked({ checked: !checked });
  const box = await card.boundingBox();
  const nextBox = await nextCard.boundingBox();

  await openCode(card);
  await expect(card.getByRole("checkbox")).toHaveCount(0);
  expect(await card.boundingBox()).toEqual(box);
  expect(await nextCard.boundingBox()).toEqual(nextBox);

  await getBackButton(card).click();
  await expect(getCode(card)).toHaveCount(0);
  await expect(checkbox).toBeChecked({ checked: !checked });
});

test("the bar keeps its buttons in place, and they go back to the preview", async ({
  page,
}) => {
  // The parts of the panel are below each other in a narrow card, so the code
  // and the command take turns.
  await page.setViewportSize({ width: 1000, height: 720 });
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  const codeButton = getCodeButton(card);
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  const places = await getBarPlaces(card);

  await openCode(card);
  await expect(codeButton).toHaveAttribute("aria-pressed", "true");
  expect(await getBarPlaces(card)).toEqual(places);
  // While the panel slides in, `hover` tries again with the button at another
  // edge of the screen, which scrolls the page away from the card.
  await expect(card.locator("[data-panel-slide]")).toHaveAttribute(
    "data-enter",
  );
  await expect
    .poll(() =>
      card.evaluate(
        (element) =>
          element
            .getAnimations({ subtree: true })
            .filter((animation) => animation instanceof CSSTransition).length,
      ),
    )
    .toBe(0);
  // The scroll doesn't change the state of the button.
  await copyPrompt.hover();
  await page.mouse.wheel(0, -600);
  await expect(
    card.getByRole("heading", { name: "Ariakit MCP" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(codeButton).toHaveAttribute("aria-pressed", "true");
  await codeButton.click();
  await expect(codeButton).toHaveAttribute("aria-pressed", "false");
  await expect(getCode(card)).toHaveCount(0);

  await copyPrompt.click();
  await expect(getCommand(card)).toBeVisible();
  await expect(codeButton).toHaveAttribute("aria-pressed", "false");
  expect(await getBarPlaces(card)).toEqual(places);
  // In an open panel, the button goes to the code.
  await codeButton.click();
  await expect(codeButton).toHaveAttribute("aria-pressed", "true");
  await expect(
    card.getByRole("heading", { name: "Command line" }),
  ).not.toBeInViewport();
  await getBackButton(card).click();
  await expect(getCode(card)).toHaveCount(0);

  await openCode(card);
  await card.getByRole("button", { name: "Reload preview" }).click();
  await expect(getCode(card)).toHaveCount(0);
});

test("Escape returns the focus to the button that opened the panel", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  const codeButton = getCodeButton(card);

  await copyPrompt.press("Enter");
  // The panel loads first, so the wait uses the test budget.
  await getCommand(card).waitFor();
  // The focus stays in the bar, so a second press goes back.
  await expect(getBackButton(card)).toBeFocused();
  await getCommand(card).focus();
  await page.keyboard.press("Escape");
  // The panel still has its own button while it slides away.
  await expect(getCode(card)).toHaveCount(0);
  await expect(copyPrompt).toBeFocused();

  await codeButton.press("Enter");
  await expect(codeButton).toBeFocused();
  await expect(getCode(card)).toContainText("export default");
  await getCode(card).focus();
  await page.keyboard.press("Escape");
  await expect(getCode(card)).toHaveCount(0);
  await expect(codeButton).toBeFocused();
});

test("each card opens its own panel", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  const otherCard = await getCard(page, "With Icons");
  await openCode(card);
  await openCode(otherCard);
  await expect(getCode(card)).toBeVisible();
  // Escape closes the one with the focus.
  await getCode(otherCard).focus();
  await page.keyboard.press("Escape");
  await expect(getCode(otherCard)).toHaveCount(0);
  await expect(getCode(card)).toBeVisible();
});

test("the button in the panel shows the result of the copy", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  await copyPrompt.click();
  // Not all browsers let the test copy.
  const result = card.getByRole("button", { name: /Copied|Couldn't copy/ });
  // The panel loads first, so the wait uses the test budget.
  await result.waitFor();
  // The panel slides up and the button bounces, but the link beside it keeps
  // its x.
  const setup = card.getByRole("link", { name: "Set up the server" });
  const setupX = (await setup.boundingBox())?.x;
  await expect(result).toBeVisible();
  await expect(getBackButton(card)).toBeVisible();
  await expect(result).toHaveCount(0);
  await expect(copyPrompt).toHaveCount(1);
  // The button keeps its width.
  expect((await setup.boundingBox())?.x).toBe(setupX);

  // A result doesn't stay for the next time.
  await copyPrompt.click();
  await expect(result).toBeVisible();
  await getBackButton(card).click();
  await expect(result).toHaveCount(0);
  await expect(copyPrompt).toHaveCount(1);
});

test("the code button opens the panel at the code", async ({ page }) => {
  // The parts of the panel are below each other in a narrow card.
  await page.setViewportSize({ width: 1000, height: 720 });
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  const heading = card.getByRole("heading", { name: "Code", exact: true });
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  await openCode(card);
  // Until the old label in the bar leaves, the bar also has this name.
  await expect(getBackButton(card)).toBeVisible();
  // The code starts below the row with the button that copies the prompt.
  const getSpace = async () => {
    const row = await copyPrompt.boundingBox();
    const box = await heading.boundingBox();
    return row && box && box.y - row.y - row.height;
  };
  await expect.poll(getSpace).toBeGreaterThan(0);
  await expect.poll(getSpace).toBeLessThan(40);
});

for (const { path, name, place } of [
  { path: "/react/recipes/badge/", name: "Badge", place: "in" },
  {
    path: "/react/components/getting-started/",
    name: "Grouped Options",
    place: "outside",
  },
]) {
  test(`a card ${place} a gallery keeps its brand edge while the panel has the focus`, async ({
    page,
  }) => {
    await gotoAndSettle(page, path);
    const card = await getCard(page, name);
    // A card with its code below it has no button for the code.
    await card.getByRole("button", { name: "Copy prompt" }).click();
    await getPanelCode(card).waitFor();
    const cardWindow = card.locator("[data-preview-card]");
    await expect.poll(() => hasBrandEdge(cardWindow)).toBe(true);
    await page.getByRole("heading", { level: 1 }).click();
    await expect.poll(() => hasBrandEdge(cardWindow)).toBe(false);
    await getPanelCode(card).click();
    await expect.poll(() => hasBrandEdge(cardWindow)).toBe(true);
  });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the command goes into the row as its block goes under it: ${reducedMotion}`, async ({
    browserName,
    page,
  }) => {
    // Safari skips links with Tab alone.
    const tabKey = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.emulateMedia({ reducedMotion });
    // The parts of the panel are below each other in a narrow card.
    await page.setViewportSize({ width: 1000, height: 720 });
    await gotoAndSettle(page, "/react/recipes/badge/");
    const card = await getCard(page, "Badge");
    await card.getByRole("button", { name: "Copy prompt" }).click();
    // The button bounces as the result arrives, and has its place once the
    // result ends. The result shows only for a moment, so nothing comes before
    // this wait. The panel loads first, so it uses the test budget.
    await card.getByRole("button", { name: /Copied|Couldn't copy/ }).waitFor();
    await expect(getCode(card)).toContainText("export default");
    const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
    const setup = card.getByRole("link", { name: "Set up the server" });
    // The command looks the same in both places.
    const commands = card.getByRole("region", { name: "Command" });
    const [row, block] = [commands.first(), commands.last()];
    await expect(row.locator(".line")).toHaveText(
      "npx ariakit@latest add badge",
    );
    expect(await row.locator("code").innerHTML()).toBe(
      await block.locator("code").innerHTML(),
    );
    const rowCopy = row.getByRole("button");
    const blockCopy = getCommandPart(card).getByRole("button");
    await expect(copyPrompt).toBeVisible();
    // The command in the row takes no focus before it is there.
    await copyPrompt.focus();
    await page.keyboard.press(tabKey);
    await expect(setup).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(block).toBeFocused();
    await blockCopy.focus();

    // The pointer is over the row that stays, so the wheel scrolls the panel.
    await copyPrompt.hover();
    // The focus can scroll the page too, so the place is from the card.
    const getPlace = async () => {
      const cardBox = await card.boundingBox();
      const box = await copyPrompt.boundingBox();
      return cardBox && box && { x: box.x - cardBox.x, y: box.y - cardBox.y };
    };
    const place = await getPlace();
    await page.mouse.wheel(0, 600);
    // The focus goes with the command, and Copy prompt stays in the panel.
    await expect(rowCopy).toBeFocused();
    await expect(copyPrompt).toBeInViewport({ ratio: 1 });
    // Both parts of the row are as tall.
    const rowBox = await row.locator("..").boundingBox();
    const promptBox = await copyPrompt.boundingBox();
    expect(rowBox?.height).toBe(promptBox?.height);
    expect(rowBox?.y).toBe(promptBox?.y);
    await expect(row).toHaveCSS("scrollbar-width", "none");
    expect((await getPlace())?.x).toBe(place?.x);
    // The focus in the row doesn't scroll the panel.
    const codeBox = await getCode(card).boundingBox();
    await page.keyboard.press(`Shift+${tabKey}`);
    await expect(row).toBeFocused();
    await page.keyboard.press(`Shift+${tabKey}`);
    await expect(copyPrompt).toBeFocused();
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(rowCopy).toBeFocused();
    await flushFrames(page);
    expect(await getCode(card).boundingBox()).toEqual(codeBox);
    // The button that copies the code comes before it.
    await page.keyboard.press(tabKey);
    await expect(card.getByRole("button", { name: "Copy code" })).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(getCode(card)).toBeFocused();

    // The focus of the button scrolled the panel up to it. Firefox doesn't
    // scroll down again for the code, so the row can still be hidden.
    await card
      .locator(".ui-scroller")
      .first()
      .evaluate((panel) => {
        panel.scrollTo({ top: panel.scrollHeight, behavior: "instant" });
      });
    await expect(async () => {
      await rowCopy.focus();
      await expect(rowCopy).toBeFocused({ timeout: 100 });
    }).toPass();
    await copyPrompt.hover();
    await page.mouse.wheel(0, -600);
    await expect(blockCopy).toBeFocused();
    await expect.poll(getPlace).toEqual(place);
  });
}

// A card in a low window is not taller than the window.
for (const height of [900, 400]) {
  test(`the prompt and the command stay whole beside the code in a window ${height}px tall`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height });
    await gotoAndSettle(page, "/react/recipes/carousel/");
    // A card of a full row has a column for them.
    const card = await getCard(page, "Multiple Slides per View");
    await openCode(card);
    const code = getCode(card);
    const heading = card.getByRole("heading", { name: "Ariakit MCP" });
    const command = getCommand(card);
    const parts = [
      heading,
      card.getByRole("button", { name: "Copy prompt" }),
      card.getByRole("link", { name: "Set up the server" }),
      command,
    ];
    // The page can still scroll to the card, so the places are from the card.
    const getY = async (part: Locator) => {
      const cardBox = await card.boundingBox();
      const box = await part.boundingBox();
      return Math.round((box?.y ?? 0) - (cardBox?.y ?? 0));
    };
    const getPlaces = () => Promise.all(parts.map(getY));
    // The column has no scroll area of its own, so the wheel over it scrolls
    // the code.
    await heading.hover();
    const places = await getPlaces();
    const codeY = await getY(code);
    const cardBox = await card.locator("[data-preview-card]").boundingBox();
    const commandBox = await command.boundingBox();
    if (!cardBox || !commandBox) throw new Error("The panel is not visible");
    // The browser rounds the edges of each box.
    expect(commandBox.y + commandBox.height).toBeLessThanOrEqual(
      cardBox.y + cardBox.height + 0.5,
    );
    await page.mouse.wheel(0, 600);
    await expect.poll(() => getY(code)).toBe(codeY - 600);
    expect(await getPlaces()).toEqual(places);
  });
}

test("the end of the parts beside the code comes first in a panel too low for them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 300 });
  await gotoAndSettle(page, "/react/recipes/carousel/");
  const card = await getCard(page, "Multiple Slides per View");
  await openCode(card);
  await card.getByRole("heading", { name: "Ariakit MCP" }).hover();
  // How far the command goes past the end of the card.
  const getOverflow = async () => {
    const cardBox = await card.locator("[data-preview-card]").boundingBox();
    const box = await getCommand(card).boundingBox();
    if (!cardBox || !box) throw new Error("The panel is not visible");
    return Math.round(box.y + box.height - cardBox.y - cardBox.height);
  };
  expect(await getOverflow()).toBeGreaterThan(0);
  // Much less than the height of the code.
  await page.mouse.wheel(0, 200);
  await expect.poll(getOverflow).toBeLessThanOrEqual(0);
});

test("a card outside a gallery opens the same panel", async ({ page }) => {
  await gotoAndSettle(page, "/react/components/getting-started/");
  const card = await getCard(page, "Grouped Options");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  // The panel loads first, so the wait uses the test budget.
  await getCommand(card).waitFor();
  await expect(getCommand(card)).toContainText("add combobox/grouped-options");
  await expect(getCode(card)).toContainText("export default function Example");
  await getCommand(card).focus();
  await page.keyboard.press("Escape");
  await expect(getCode(card)).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeFocused();
});

test("the parts of a covered example take no focus", async ({
  browserName,
  page,
}) => {
  // Safari skips links with Tab alone.
  const tabKey = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await gotoAndSettle(page, "/react/recipes/carousel/");
  const card = await getCard(page, "Carousel");
  // This button sets its own visibility, so it shows in a hidden parent.
  await expect(card.getByRole("button", { name: "Next slide" })).toBeVisible();
  await openCode(card);
  await card.getByRole("link", { name: "Open preview in a new tab" }).focus();
  await page.keyboard.press(tabKey);
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeFocused();
});

test("Escape closes the menu over the panel and keeps the panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  await openCode(card);
  await page.getByRole("button", { name: "Menu, Badge" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(getCode(card)).toBeVisible();
});
