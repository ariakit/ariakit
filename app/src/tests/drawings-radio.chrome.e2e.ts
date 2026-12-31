/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/radio/";

test("the space of a radio label is larger than the one of the radios", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The space in a group");
  const labels = getLabels(figure);
  const gap = figure.getByRole("slider", { name: "Gap of the groups" });
  // The radios, and then the cards, which get one step more. The second value
  // is two thirds of the first one.
  await expect(labels).toHaveText(["12", "8", "16", "10.7"]);
  await gap.press("Home");
  await expect(labels).toHaveText(["4", "2.7", "8", "5.3"]);
  await gap.press("End");
  await expect(labels).toHaveText(["20", "13.3", "24", "16"]);
});

test("a segmented control has the height of the button beside it", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "A segmented control");
  const labels = getLabels(figure);
  const result = figure.getByRole("status");
  const corner = figure.getByRole("slider", { name: "Corner" });
  // The button, a segment, and the corners of the surface and of the segment.
  await expect(labels).toHaveText(["40", "36", "corner 10", "corner 8"]);
  await expect(result).toContainText(
    "the control is 40px, and the button is 40px.",
  );
  await corner.press("End");
  await expect(labels).toHaveText(["40", "36", "corner 18", "corner 16"]);
  await corner.press("Home");
  await expect(labels).toHaveText(["40", "36", "corner 4", "corner 2"]);
  await expect(result).toContainText(
    "The corner of the control is 2px larger.",
  );
  await figure.getByRole("switch", { name: "Surface" }).uncheck();
  await expect(labels).toHaveText(["40", "40", "corner 2"]);
  await expect(result).toContainText(
    "Its segments are 40px tall, and the button is 40px.",
  );
});

test("the values of the radio drawings stay in view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const spacing = await showDrawing(page, "The space in a group");
  const gap = spacing.getByRole("slider", { name: "Gap of the groups" });
  const segments = await showDrawing(page, "A segmented control");
  const corner = segments.getByRole("slider", { name: "Corner" });
  for (const key of ["Home", "End"]) {
    await gap.press(key);
    await expectReadableLabels(page, spacing, 4);
    await corner.press(key);
    await expectReadableLabels(page, segments, 4);
  }
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 320, height: 800 },
]) {
  test(`the radio drawings have room for a larger font at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await gotoAndSettle(page, path);
    await page.addStyleTag({ content: "html { font-size: 20px !important }" });
    const spacing = await showDrawing(page, "The space in a group");
    await expect(getLabels(spacing)).toHaveText(["15", "10", "20", "13.3"]);
    await expectReadableLabels(page, spacing, 4);
    const groups = spacing.getByRole("radiogroup");
    await expect(groups).toHaveCount(2);
    for (const group of await groups.all()) {
      // The stage cuts off what has no room.
      await group.scrollIntoViewIfNeeded();
      await expect(group).toBeInViewport({ ratio: 1 });
    }
    const segments = await showDrawing(page, "A segmented control");
    await expect(getLabels(segments).first()).toHaveText("50");
    await expect(segments.getByRole("status")).toContainText(
      "the control is 50px, and the button is 50px.",
    );
    await expectReadableLabels(page, segments, 4);
    // The rest of the control can be cut off, but not the measured corner.
    await expect(
      segments.getByRole("radio", { name: "List" }),
    ).toBeInViewport();
  });
}
