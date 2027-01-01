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
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/select/";

test("the select drawing tells when the options leave the edge of the value", async ({
  page,
}) => {
  // The narrowest screen, where a label has the least room.
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Where the value and the options");
  const status = figure.getByRole("status");
  const icon = figure.getByLabel("Icon in the button");
  const before = figure.getByRole("radio", { name: "Check before" });

  await expect(status).toContainText("the checkmark is below the chevron");
  await expectReadableLabels(page, figure, 2);

  await icon.check();
  await expect(status).toContainText("The icon moves the value");
  await expectReadableLabels(page, figure, 3);

  await before.check();
  await expect(status).toContainText("the checkmark is below the icon");
  await expectReadableLabels(page, figure, 1);

  await icon.uncheck();
  await expect(status).toContainText("The checkmark moves the options");
  await expectReadableLabels(page, figure, 2);
});

test("the select drawing keeps the width of the popup with a sizer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The width of the button");
  const status = figure.getByRole("status");
  const sizer = figure.getByLabel("Sizer");
  const choose = (name: string) => figure.getByRole("radio", { name }).check();
  /** Reads how far the options moved, which is the last number of the text. */
  const getDistance = async () =>
    Number((await status.textContent())?.match(/moved (\d+)px/)?.[1] ?? 0);

  await expect(status).toContainText("the popup stays as it is");
  await expectReadableLabels(page, figure, 2);
  await choose("None");
  await expect(status).toContainText("the longest text");
  await expectReadableLabels(page, figure, 2);

  await sizer.uncheck();
  await expect(status).toContainText("the longest text");
  await choose("Two");
  await expect(status).toContainText("the popup followed it");
  const distance = await getDistance();
  await choose("Easy");
  // This text is much shorter, so the popup moves further.
  await expect.poll(getDistance).toBeGreaterThan(distance);
  await expectReadableLabels(page, figure, 2);
});

test("the select drawing lines up the search field with the options", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The search field");
  const status = figure.getByRole("status");
  await expect(status).toContainText("starts where the options start");
  await expectReadableLabels(page, figure, 1);
  await figure.getByLabel("Frame around the field").uncheck();
  await expect(status).toContainText("starts 4px before the options");
  await expectReadableLabels(page, figure, 2);
});
