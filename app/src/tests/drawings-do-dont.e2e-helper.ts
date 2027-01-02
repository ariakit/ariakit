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

const sizes = [
  { width: 1440, fontSize: 16 },
  { width: 1440, fontSize: 20 },
  { width: 320, fontSize: 16 },
  { width: 320, fontSize: 20 },
  { width: 375, fontSize: 24 },
  // The narrowest scenes side by side, where more texts wrap.
  { width: 640, fontSize: 16 },
];

/**
 * Adds a test that the do/don't drawings of a page fit from a phone to a wide
 * screen, also with larger text. Takes the start of the two texts of each
 * drawing, by the name of the drawing. The test doesn't see content that goes
 * over the left or the top edge, or that a part of the scene cuts off. Test
 * that, and what people can do in the two scenes, on your own with
 * `showDoDont`.
 */
export function testDoDontFit(
  path: string,
  drawings: Record<string, DoDontText>,
) {
  test(`do and don't fit on ${path}`, async ({ page }) => {
    await gotoAndSettle(page, path);
    for (const { width, fontSize } of sizes) {
      await test.step(`${width}px with ${fontSize}px text`, async () => {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate((size) => {
          const { style } = document.documentElement;
          style.setProperty("font-size", `${size}px`, "important");
        }, fontSize);
        for (const [name, text] of Object.entries(drawings)) {
          const { figure, good, bad } = await showDoDont(page, name);
          await expect(figure).toContainText(`Do: ${text.do}`);
          await expect(figure).toContainText(`Don’t: ${text.dont}`);

          const goodBox = await getBox(good);
          const badBox = await getBox(bad);
          // Two scenes side by side need 37rem. Larger text needs more room, so
          // the scenes of most drawings then stack on a wide screen too.
          const { width: figureWidth } = await getBox(figure);
          if (figureWidth < 37 * fontSize) {
            expect(badBox.y).toBeGreaterThan(goodBox.y + goodBox.height);
          } else {
            expect(badBox.y).toBe(goodBox.y);
            // So the lines above the two texts are one line.
            expect(badBox.height).toBe(goodBox.height);
            // The line between them takes one pixel.
            const difference = Math.abs(badBox.width - goodBox.width);
            expect(difference).toBeLessThanOrEqual(1);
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
  });
}
