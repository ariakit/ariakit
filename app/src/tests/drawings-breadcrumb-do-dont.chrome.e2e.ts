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
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/recipes/breadcrumb/";
const name = "A trail that scrolls beside a button";

testDoDontFit(path, {
  [name]: {
    do: "Set min-w-0 around the trail.",
    dont: "Leave out min-w-0.",
  },
});

/** Returns where the button and the trail are in the card of a scene. */
function measure(scene: Locator) {
  return scene.evaluate((element) => {
    const button = element.querySelector("button");
    const trail = element.querySelector("ol")?.parentElement;
    const card = element.firstElementChild;
    if (!button || !trail || !card) throw new Error("Missing element");
    const buttonRight = button.getBoundingClientRect().right;
    return {
      buttonWidth: button.getBoundingClientRect().width,
      pastCard: buttonRight - card.getBoundingClientRect().right,
      pastScene: buttonRight - element.getBoundingClientRect().right,
      hiddenTrail: trail.scrollWidth - trail.clientWidth,
    };
  });
}

test("the trail pushes the button over the edge only in the bad scene", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, name);
  for (const [width, fontSize] of [
    [1440, 16],
    [640, 16],
    [320, 20],
    [375, 24],
  ] as const) {
    await test.step(`${width}px, ${fontSize}px text`, async () => {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((size) => {
        const { style } = document.documentElement;
        style.setProperty("font-size", `${size}px`, "important");
      }, fontSize);
      const inside = await measure(good);
      expect(inside.pastCard).toBeLessThan(0);
      expect(inside.hiddenTrail).toBeGreaterThan(fontSize / 2);

      const outside = await measure(bad);
      // Enough of the button is past the edge that people see it at once.
      expect(outside.pastCard).toBeGreaterThan(outside.buttonWidth / 3);
      expect(outside.pastScene).toBeLessThan(0);
      expect(outside.hiddenTrail).toBe(0);
    });
  }

  // The first name is there, at the start of the row.
  await good.getByText("Baking").scrollIntoViewIfNeeded();
  await expect(good.getByText("Baking")).toBeInViewport({ ratio: 1 });
});
