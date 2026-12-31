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
import { flushFrames } from "#app/test-utils/preview.ts";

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

/**
 * Checks that a drawing has this many labels, and that none of them goes over
 * an edge of the drawing or covers another one.
 */
export async function expectReadableLabels(
  page: Page,
  figure: Locator,
  count: number,
) {
  // The labels follow a change on the next frame, which no page state reports.
  await flushFrames(page);
  await expect(getLabels(figure)).toHaveCount(count);
  const problems = await getLabels(figure).evaluateAll((elements) => {
    const drawing = elements[0]?.closest("figure")?.firstElementChild;
    if (!drawing) return ["no drawing"];
    const edge = drawing.getBoundingClientRect();
    const labels = elements.map((label) => ({
      text: label.textContent,
      box: label.getBoundingClientRect(),
    }));
    const problems: string[] = [];
    labels.forEach(({ text, box }, index) => {
      const fits =
        box.left >= edge.left &&
        box.right <= edge.right &&
        box.top >= edge.top &&
        box.bottom <= edge.bottom;
      if (!fits) {
        problems.push(`${text} is cut`);
      }
      for (const other of labels.slice(index + 1)) {
        const width =
          Math.min(box.right, other.box.right) -
          Math.max(box.left, other.box.left);
        const height =
          Math.min(box.bottom, other.box.bottom) -
          Math.max(box.top, other.box.top);
        if (width > 1 && height > 1) {
          problems.push(`${other.text} covers ${text}`);
        }
      }
    });
    return problems;
  });
  expect(problems).toEqual([]);
}
