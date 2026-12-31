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
import type { NamesAnswer } from "ariakit/protocol";
import type { PlusAccess, PlusAccessAnswer } from "#app/lib/plus-access.ts";

/**
 * Returns the card of an example once it hydrated. A card hydrates as it comes
 * near the viewport, and a click before then does nothing. On a slow runner,
 * this can take longer than the assertion timeout, so the wait uses the test
 * budget.
 */
export async function getCard(page: Page, name: string) {
  const card = page.getByRole("region", { name, exact: true });
  await card.scrollIntoViewIfNeeded();
  // Astro removes the attribute of the island once it hydrates.
  await card
    .locator("astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
  return card;
}

export function getCodeButton(card: Locator) {
  return card.getByRole("button", { name: "Code", exact: true });
}

/** The button in the bar that goes back to the preview. */
export function getBackButton(card: Locator) {
  return card.getByRole("button", { name: "Show preview" });
}

/** The scroll area with the code of the panel. */
export function getCode(card: Locator) {
  return card.getByRole("region", { name: "Code", exact: true });
}

/** The scroll area with the code of the panel, also in a card with its code. */
export function getPanelCode(card: Locator) {
  return getCode(card.locator("[data-preview-card]"));
}

/** Opens the panel of a card at its code, and waits for the code. */
export async function openCode(card: Locator) {
  await getCodeButton(card).click();
  // The panel loads first, so the wait uses the test budget, as in `getCard`.
  await getCode(card).waitFor();
  await expect(getCode(card)).toContainText("export default");
}

/**
 * The scroll area with the command, in its own part of the panel or in the row
 * at its top. The other one is inert, which Playwright still finds by its role.
 */
export function getCommand(card: Locator) {
  return card
    .getByRole("region", { name: "Command", exact: true })
    .and(card.page().locator(":not([inert] *)"));
}

/**
 * The part of the panel with the command and the button that copies it. The row
 * at the top of the panel is outside of it.
 */
export function getCommandPart(card: Locator) {
  const heading = card.page().getByRole("heading", { name: "Command line" });
  return card.locator("[data-code-box]").filter({ has: heading });
}

/** Answers in place of the server, which only knows visitors without Plus. */
export async function routeAccess(page: Page, access: PlusAccess) {
  const answer: PlusAccessAnswer = { access };
  await page.route("**/api/plus/access", (route) =>
    route.fulfill({ json: answer }),
  );
}

/**
 * Leaves the browser tab and comes back to it. A headless browser fires no
 * visibilitychange event, so the page fakes one.
 */
export async function leaveAndReturn(page: Page) {
  await page.evaluate(() => {
    const setVisibility = (visibility: DocumentVisibilityState) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => visibility,
      });
      window.dispatchEvent(new Event("visibilitychange"));
    };
    setVisibility("hidden");
    setVisibility("visible");
  });
}

/**
 * Answers in place of the server, whose names depend on the last release.
 * Returns the requests, which the page adds to.
 */
export async function routeNames(
  page: Page,
  names: NamesAnswer["names"] | null,
) {
  const requests: string[] = [];
  await page.route("**/api/cli/v1/names", (route) => {
    requests.push(route.request().url());
    if (!names) return route.fulfill({ status: 500 });
    const answer: NamesAnswer = { version: "2027-01-14", commit: null, names };
    return route.fulfill({ json: answer });
  });
  return requests;
}
