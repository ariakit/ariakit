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

/** Finds the names and values in the hidden layer over a drawing. */
export function getLabels(figure: Locator) {
  return figure.locator("[aria-hidden] > span.w-max");
}

/** Scrolls to a drawing of a page, and waits until it works. */
export async function showDrawing(page: Page, name: string) {
  const figure = page.getByRole("figure", { name });
  await figure.scrollIntoViewIfNeeded();
  // The labels show once an effect of the drawing measured it. The effects that
  // listen to the wheel run before that one, but after Astro marks the island
  // as hydrated. The script loads at the same time as the examples near it, so
  // it can take longer than an assertion waits.
  await expect(getLabels(figure).first()).toBeVisible({ timeout: 15_000 });
  return figure;
}
