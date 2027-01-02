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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { expectRoomForHeard } from "./drawings-heard-room.e2e-helper.ts";
import {
  expectHeard,
  expectSameHeight,
  getHeard,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getContrasts,
  getLabels,
  showContrastDrawing,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/text-field/";

for (const { contrast, floor } of [
  { contrast: "no-preference", floor: 3 },
  { contrast: "more", floor: 4.5 },
] as const) {
  test(`the edges of the text fields keep ${floor}:1 on every page`, async ({
    page,
  }) => {
    await page.emulateMedia({ contrast });
    await gotoAndSettle(page, path);
    const figure = await showContrastDrawing(page, "edges of text fields");
    const lightness = figure.getByRole("slider", {
      name: "Lightness of the page",
    });
    for (let value = 100; value >= 0; value -= 10) {
      await lightness.fill(`${value}`);
      // The drawing measures the new page on the next frame, and the values of
      // the last page can also be right.
      await flushFrames(page);
      await expect
        .poll(async () => {
          const [neutral = 0, warning = 0, quiet = 0] =
            await getContrasts(figure);
          return {
            neutral: neutral >= floor,
            warning: warning >= floor,
            // The field that turns the floor off.
            quiet: quiet >= 1 && quiet < floor,
          };
        })
        .toEqual({ neutral: true, warning: true, quiet: true });
    }
  });
}

test("the labels move above their fields in a narrow grid", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Labels beside their fields");
  const width = figure.getByRole("slider", { name: "Width of the grid" });
  const result = figure.getByRole("status");
  const label = figure.getByText("Name", { exact: true });
  const field = figure.getByRole("textbox", { name: "Name" });
  const isAbove = async () => {
    const labelBox = await label.boundingBox();
    const fieldBox = await field.boundingBox();
    if (!labelBox || !fieldBox) return null;
    return labelBox.y + labelBox.height <= fieldBox.y + 1;
  };
  // The drawing copies the width at which the layout changes.
  await width.fill("20");
  await expect.poll(isAbove).toBe(false);
  await expect(result).toContainText(/^Both fields start [\d.]+px/);
  await expectReadableLabels(page, figure, 1);
  await width.fill("19");
  await expect.poll(isAbove).toBe(true);
  await expect(result).toContainText("The grid is narrower than 20rem");
  await expect(getLabels(figure)).toHaveCount(0);
});

test("the side of the labels keeps the edge of the fields", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Labels beside their fields");
  const column = getLabels(figure);
  await expect(column).toHaveText(/^[\d.]+$/);
  const width = await column.textContent();
  const fields = figure.getByRole("textbox");
  await expect(fields).toHaveCount(2);
  const getStarts = () =>
    fields.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().left),
    );
  const starts = await getStarts();
  expect(starts[0]).toBe(starts[1]);
  await expectReadableLabels(page, figure, 1);
  await figure.getByRole("radio", { name: "Start" }).check();
  await expectReadableLabels(page, figure, 1);
  await expect(column).toHaveText(`${width}`);
  expect(await getStarts()).toEqual(starts);
});

const heardName = "What a screen reader reads for four text fields";

test("the drawing says what the browser gives for each text field", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, heardName);
  const items = figure.getByRole("listitem");
  const fields = [
    ["Email", "text field", "required", "We send the receipt here."],
    [
      "Door code",
      "text field",
      "52",
      "invalid",
      "Enter 4 digits. It opens the front door.",
    ],
    ["Username", "text field", "marta", "The name is available."],
    ["Amount", "text field", "250", "In US dollars."],
  ];
  await expect(items).toHaveCount(fields.length);
  for (const [index, heard] of fields.entries()) {
    const item = items.nth(index);
    await expectHeard(item, item.getByRole("textbox"), heard);
  }
});

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the lines of the text fields have room at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    const figure = await showHeardDrawing(page, heardName);
    await expect.poll(() => getHeard(figure)).toHaveLength(4);
    await expectRoomForHeard(figure, 4);
  });
}

for (const width of [1280, 320]) {
  test(`the line of the door code follows its error at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showHeardDrawing(page, heardName);
    const item = figure.getByRole("listitem").nth(1);
    const input = item.getByRole("textbox", { name: "Door code" });
    await expectSameHeight(figure, () => input.fill("5208"));
    await expectHeard(item, input, [
      "Door code",
      "text field",
      "5208",
      "It opens the front door.",
    ]);
  });
}

test("a long word breaks in the lines of the text fields", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, heardName);
  const word = "a".repeat(80);
  await figure.getByRole("textbox").first().fill(word);
  await expect
    .poll(async () => (await getHeard(figure)).flat())
    .toContain(word);
  const line = figure.locator("[data-heard]:visible").getByText(word);
  const box = await line.boundingBox();
  const figureBox = await figure.boundingBox();
  expect(box).not.toBeNull();
  expect(figureBox).not.toBeNull();
  if (!box || !figureBox) return;
  expect(box.x + box.width).toBeLessThanOrEqual(figureBox.x + figureBox.width);
});
