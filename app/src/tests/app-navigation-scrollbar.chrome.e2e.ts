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
import { routePhotos } from "#app/test-utils/photos.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// Headless Chrome hides scrollbars. Without the flag, a styled scrollbar has
// the same width on any system.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const pagePath = "/react/recipes/truncated-text/";

// The links lead to pages with photos.
test.beforeEach(({ page }) => routePhotos(page));

function getLink(page: Page, name: string) {
  return page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name });
}

// The scroll area has no role or name of its own.
function getScrollArea(page: Page) {
  return page
    .getByRole("navigation", { name: "Site" })
    .locator(".ui-disclosure-content-body", {
      has: page.locator("[aria-current='page']"),
    });
}

/**
 * Sets the width of all scrollbars. Headless Chrome can't show scrollbars only
 * during a scroll, so a width of 0 stands for them, since they take no room.
 */
async function setScrollbarWidth(page: Page, width: number) {
  // The client router replaces the style elements of the page, but it keeps
  // this style sheet.
  await page.addInitScript((width) => {
    const sheet = new CSSStyleSheet();
    // The scroller style recipe sets a color, and Chrome ignores
    // ::-webkit-scrollbar with any scrollbar-color other than auto.
    sheet.replaceSync(`
      * { scrollbar-color: auto !important; }
      ::-webkit-scrollbar { width: ${width}px; }
    `);
    document.adoptedStyleSheets.push(sheet);
  }, width);
}

/**
 * Goes to the page of a link that is in view in the scrolled navigation.
 */
async function clickLink(page: Page, name: string) {
  await getLink(page, name).click();
  // Page loads have no time limit of their own in this config, so the next page
  // gets the time of the test.
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible({
    timeout: 0,
  });
  await expect(getLink(page, name)).toHaveAttribute("aria-current", "page");
  await expect(getLink(page, "App Shell")).not.toBeInViewport();
  // The browser sends the scroll event of the restored position on the next
  // frame, which must not show the scrollbar. No state tracks that event.
  await flushFrames(page);
}

test("a link of the scrolled navigation doesn't show its scrollbar", async ({
  page,
}) => {
  // One page load and two client navigations that fetch a page.
  test.setTimeout(test.info().timeout * 2);
  await setScrollbarWidth(page, 0);
  await gotoAndSettle(page, pagePath);
  await expect(getLink(page, "Truncated Text")).toBeInViewport();
  await clickLink(page, "Tooltip");
  await expect(getScrollArea(page)).toHaveCSS("scrollbar-width", "none");
  await clickLink(page, "Skeleton");
  await expect(getScrollArea(page)).toHaveCSS("scrollbar-width", "none");
  await getScrollArea(page).hover();
  await page.mouse.wheel(0, -50);
  await expect(getScrollArea(page)).toHaveCSS("scrollbar-width", "auto");
});

test("a scrollbar that takes room stays after a link of the navigation", async ({
  page,
}) => {
  await setScrollbarWidth(page, 15);
  await gotoAndSettle(page, pagePath);
  await expect(getLink(page, "Truncated Text")).toBeInViewport();
  await clickLink(page, "Tooltip");
  await expect(getScrollArea(page)).toHaveCSS("scrollbar-width", "auto");
  const room = await getScrollArea(page).evaluate((element) => {
    if (!(element instanceof HTMLElement)) return 0;
    return element.offsetWidth - element.clientWidth;
  });
  expect(room).toBe(15);
});
