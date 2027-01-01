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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

const url = "/react/components/popover/";
const sides = ["top", "right", "bottom", "left"];
// The drawing shows `start` first, so this order changes the alignment each
// time.
const alignments = ["center", "end", "start"];

async function showPopoverDrawing(page: Page) {
  const figure = page.getByRole("figure", { name: "popover and its button" });
  await figure.scrollIntoViewIfNeeded();
  // The line that shows the alignment comes after the drawing measured it.
  await expect(figure.locator("[aria-hidden] line").first()).toBeAttached({
    timeout: 15_000,
  });
  return figure;
}

interface PlaceParams {
  page: Page;
  figure: Locator;
  across: number;
  above: number;
}

async function placeButton({ page, figure, across, above }: PlaceParams) {
  const fill = (name: string, value: number) =>
    figure.getByRole("slider", { name }).fill(`${value}`);
  await fill("Space before the button", across);
  await fill("Space above the button", above);
  // The popover and then its marks follow the button on the next frames, which
  // no page state reports.
  await flushFrames(page);
  await flushFrames(page);
}

/** Measures the popover, and the place where it would be with enough room. */
function getPlaces(figure: Locator) {
  return figure.evaluate((figure) => {
    const stage = figure.querySelector("[aria-hidden] svg");
    const button = figure.querySelector("button");
    const popover = figure.querySelector("[role=dialog]");
    if (!stage || !button || !popover) throw new Error("No drawing");
    const origin = button.getBoundingClientRect();
    const edge = stage.getBoundingClientRect();
    const box = popover.getBoundingClientRect();
    // The place that has too little room is hatched.
    const hatch = figure.querySelector("rect[fill^=url]");
    const ghost = hatch?.getBoundingClientRect();
    return {
      placement: popover.querySelector("code")?.textContent,
      // The distance to the button.
      popover: [box.left - origin.left, box.top - origin.top],
      ghost: ghost && [ghost.left - origin.left, ghost.top - origin.top],
      space: Math.min(
        box.left - edge.left,
        box.top - edge.top,
        edge.right - box.right,
        edge.bottom - box.bottom,
      ),
    };
  });
}

/**
 * Returns how far apart two places are, or `NaN` when one of them is missing.
 */
function getDistance(place: number[] = [], other: number[] = []) {
  const [left = Number.NaN, top = Number.NaN] = place;
  const [otherLeft = Number.NaN, otherTop = Number.NaN] = other;
  return Math.hypot(left - otherLeft, top - otherTop);
}

for (const side of sides) {
  test(`the popover drawing says where a popover opens on the ${side}`, async ({
    page,
  }) => {
    await gotoAndSettle(page, url);
    const figure = await showPopoverDrawing(page);
    const caption = figure.getByRole("status");
    const check = (name: string) =>
      figure.getByRole("radio", { name, exact: true }).check();
    const capitalize = (word: string) => word[0]?.toUpperCase() + word.slice(1);
    await check(capitalize(side));
    for (const alignment of alignments) {
      const wanted = alignment === "center" ? side : `${side}-${alignment}`;
      // In the middle, each placement has enough room. The open popover starts
      // from its placement again only when that changes.
      await placeButton({ page, figure, across: 50, above: 50 });
      await check(capitalize(alignment));
      await expect(caption).toHaveText(`The popover opens at ${wanted}.`);
      const middle = await getPlaces(figure);
      expect(middle).toMatchObject({ placement: wanted, ghost: undefined });
      for (const across of [0, 50, 100]) {
        for (const above of [0, 50, 100]) {
          await placeButton({ page, figure, across, above });
          const places = await getPlaces(figure);
          const message = `${wanted} at ${across}, ${above}`;
          expect(places.space, message).toBeGreaterThan(7);
          const isOther = places.placement !== wanted;
          expect(!!places.ghost, message).toBe(isOther);
          await expect(caption, message).toContainText(
            isOther
              ? `too little room for ${wanted}, so the popover took ${places.placement}.`
              : `The popover opens at ${wanted}.`,
          );
          if (isOther) {
            expect(getDistance(places.ghost, middle.popover)).toBeLessThan(1);
            continue;
          }
          const distance = getDistance(places.popover, middle.popover);
          const moved = expect(caption, message);
          await (distance > 1 ? moved : moved.not).toContainText(
            "moves along the button",
          );
        }
      }
    }
  });
}

test("the popover of the drawing stays in its window on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, url);
  const figure = await showPopoverDrawing(page);
  for (const side of ["Top", "Right", "Bottom", "Left"]) {
    await figure.getByRole("radio", { name: side, exact: true }).check();
    for (const across of [0, 50, 100]) {
      await placeButton({ page, figure, across, above: 50 });
      const { space } = await getPlaces(figure);
      expect(space, `${side} at ${across}`).toBeGreaterThan(7);
    }
  }
});
