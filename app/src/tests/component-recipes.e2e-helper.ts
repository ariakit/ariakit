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

/**
 * Returns the section of a component page with the examples of its recipe, once
 * it hydrated. Before then, a press does nothing. On a slow runner, this can
 * take longer than the assertion timeout, so the wait uses the test budget.
 */
export async function getRecipes(page: Page) {
  const recipes = page.locator("#recipes");
  await recipes.scrollIntoViewIfNeeded();
  // Astro removes the attribute of the island once it hydrates.
  await recipes
    .locator("astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
  return recipes;
}

/** The link of each example, in the order of the row. */
export function getTileLinks(recipes: Locator) {
  return recipes.getByRole("list").getByRole("link");
}

/** The button in the section that copies the prompt and opens the popover. */
export function getPromptButton(recipes: Locator) {
  return recipes.getByRole("button", { name: "Copy prompt" });
}

/** The popover of the button that copies the prompt. */
export function getPopover(page: Page) {
  return page.getByRole("dialog", { name: "Copy prompt" });
}

/**
 * Presses the button that copies the prompt, and waits for the popover. The
 * popover loads first, so the wait uses the test budget, as in `getRecipes`.
 */
export async function openPopover(recipes: Locator) {
  await getPromptButton(recipes).click();
  const popover = getPopover(recipes.page());
  await popover.waitFor();
  return popover;
}
