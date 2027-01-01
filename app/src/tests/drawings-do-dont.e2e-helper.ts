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

interface DoDontText {
  do: string;
  dont: string;
}

/** Scrolls to a do/don't drawing of a page, and waits until it works. */
export async function showDoDont(page: Page, name: string) {
  const figure = page.getByRole("figure", { name });
  await figure.scrollIntoViewIfNeeded();
  // Astro removes the attribute once the drawing hydrates, and its controls
  // ignore clicks before that. The script loads at the same time as the
  // examples near it, so it can take longer than an assertion waits.
  await expect(
    figure.locator("xpath=ancestor::astro-island[@ssr]"),
  ).toHaveCount(0, { timeout: 15_000 });
  return {
    figure,
    good: figure.getByRole("group", { name: "Do", exact: true }),
    bad: figure.getByRole("group", { name: "Don’t", exact: true }),
  };
}

async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Missing box");
  return box;
}

/**
 * Adds tests that the do/don't drawings of a page fit from a phone to a wide
 * screen, also with larger text. Takes the start of the two texts of each
 * drawing, by the name of the drawing. The tests don't see content that goes
 * over the left or the top edge, or that a part of the scene cuts off. Test
 * that, and what people can do in the two scenes, on your own with
 * `showDoDont`.
 */
export function testDoDontFit(
  path: string,
  drawings: Record<string, DoDontText>,
) {
  for (const [width, fontSize] of [
    [1440, 16],
    [1440, 20],
    [320, 16],
    [320, 20],
    [375, 24],
  ] as const) {
    test(`do and don't fit on ${path} at ${width}px with ${fontSize}px text`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoAndSettle(page, path);
      await page.addStyleTag({
        content: `html { font-size: ${fontSize}px !important }`,
      });
      for (const [name, text] of Object.entries(drawings)) {
        const { figure, good, bad } = await showDoDont(page, name);
        await expect(figure).toContainText(`Do: ${text.do}`);
        await expect(figure).toContainText(`Don’t: ${text.dont}`);

        const goodBox = await getBox(good);
        const badBox = await getBox(bad);
        // Larger text needs more room, so the scenes stack on a wide screen
        // too.
        if (width < 640 || fontSize > 16) {
          expect(badBox.y).toBeGreaterThan(goodBox.y + goodBox.height);
        } else {
          expect(badBox.y).toBe(goodBox.y);
          // The line between them takes one pixel.
          expect(Math.abs(badBox.width - goodBox.width)).toBeLessThanOrEqual(1);
        }
        for (const [verdict, scene] of Object.entries({ good, bad })) {
          const hidden = await scene.evaluate((element) => ({
            width: element.scrollWidth - element.clientWidth,
            height: element.scrollHeight - element.clientHeight,
          }));
          expect(hidden, `${name}, ${verdict}`).toEqual({
            width: 0,
            height: 0,
          });
        }
      }
    });
  }
}
