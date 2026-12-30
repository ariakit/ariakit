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

/** Scrolls to a drawing of a page, and waits until it hydrates. */
export async function showDrawing(page: Page, name: string) {
  const figure = page.getByRole("figure", { name });
  await figure.scrollIntoViewIfNeeded();
  const island = page.locator("astro-island").filter({ has: figure });
  // The script of a drawing loads once it's in view, at the same time as the
  // examples near it, so it can take longer than an assertion waits.
  await expect(island).not.toHaveAttribute("ssr", { timeout: 15_000 });
  return figure;
}
