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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { expectHeard } from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/breadcrumb/";
const name = "A trail with less and less room";

async function getWidths(figure: Locator) {
  const texts = await getLabels(figure).allTextContents();
  return texts.map(Number);
}

test("the breadcrumb drawing says which name gets shorter", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const room = figure.getByRole("slider", { name: "Room for the trail" });
  const result = figure.getByRole("status");
  await room.press("End");
  await expect(result).toHaveText("There’s room for every name.");
  const [long = 0, short = 0] = await getWidths(figure);
  expect(long).toBeGreaterThan(short);

  await room.fill("300");
  await expect(result).toHaveText(
    "“Marketing and communication” gives up its room first. “Campaigns” keeps all of its letters.",
  );
  await expect.poll(async () => (await getWidths(figure))[1]).toBe(short);
  expect((await getWidths(figure))[0]).toBeLessThan(long);

  await room.fill("220");
  await expect(result).toContainText("they get shorter together");
  const [first = 0, second] = await getWidths(figure);
  expect(first).toBe(second);
  expect(first).toBeLessThan(short);

  await room.press("Home");
  await expect(result).toHaveText(
    "Each name still has a letter, and it can’t get shorter. The row cuts off the end of the trail.",
  );
});

test("the breadcrumb drawing marks an end that the row cuts off", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const room = figure.getByRole("slider", { name: "Room for the trail" });
  const result = figure.getByRole("status");
  const list = figure.getByRole("list");
  const last = figure.getByText("Budget", { exact: true });
  // Goes through the widths near the one that cuts off the first letter.
  const cuts: boolean[] = [];
  for (let width = 130; width <= 190; width += 6) {
    await room.fill(`${width}`);
    // The drawing measures the trail on the next frame, which no page state
    // reports.
    await flushFrames(page);
    const listBox = await list.boundingBox();
    const lastBox = await last.boundingBox();
    if (!listBox || !lastBox) throw new Error("The trail doesn't show");
    const end = lastBox.x + lastBox.width - (listBox.x + listBox.width);
    // The caption changes after more than a pixel.
    if (Math.abs(end - 1) < 0.5) continue;
    const text = expect(result);
    const cut = end > 1;
    await (cut ? text : text.not).toContainText("The row cuts off the end");
    cuts.push(cut);
  }
  expect(cuts).toContain(true);
  expect(cuts).toContain(false);
});

for (const fontSize of [16, 20]) {
  test(`the values of the breadcrumb drawing stay in view on a narrow screen with a font of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, name);
    const room = figure.getByRole("slider", { name: "Room for the trail" });
    for (const key of ["Home", "End"]) {
      await room.press(key);
      await expectReadableLabels(page, figure, 2);
    }
  });
}

const heardName = "What a screen reader reads for each step";

test("the breadcrumb drawing says what the browser gives for each step", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, heardName);
  const line = figure
    .getByRole("list", { name: "Steps" })
    .getByRole("listitem");
  const workspace = figure.locator("[href$=workspace]");
  const category = figure.getByText("Teams", { exact: true }).first();
  const link = figure.locator("[href$=marketing]");
  const current = figure.locator("[aria-current=page]");
  await expect(line).toHaveCount(4);
  await expectHeard(line.nth(0), workspace, ["Workspace", "link"]);
  await expectHeard(line.nth(1), category, ["Teams", "text"]);
  await expectHeard(line.nth(2), link, ["Marketing and communication", "link"]);
  await expectHeard(line.nth(3), current, ["Budget", "text", "current page"]);
  await expect(current).toHaveAttribute("aria-current", "page");
  // The page cuts the name that the line has in full.
  const isCut = await link
    .locator(".ui-breadcrumb-label--truncate")
    .evaluate((label) => label.scrollHeight > label.clientHeight);
  expect(isCut).toBe(true);
  // Without a label, the icon has no name.
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await expectHeard(line.nth(0), workspace, ["no name", "link"]);
  // The drawing adds no landmark to the page.
  await expect(figure.getByRole("navigation")).toHaveCount(0);
});

for (const width of [1280, 320]) {
  test(`each step of the breadcrumb drawing has a number at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showDrawing(page, heardName);
    await expectReadableLabels(page, figure, 4);
    await expect(getLabels(figure)).toHaveText(["1", "2", "3", "4"]);
  });
}
