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
import {
  expectBrowserHeard,
  getHeard,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

/** Reads the start of the title and of the first text of the table. */
function getStarts(figure: Locator) {
  return figure.evaluate((element) => {
    const read = (selector: string) =>
      element.querySelector(selector)?.getBoundingClientRect().left ?? null;
    return {
      card: read("[data-card]"),
      title: read("[data-title]"),
      text: read("[data-text]"),
      table: read(".ui-table-container"),
    };
  });
}

test("the cell drawing shows that a slot has even distances", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/table/");
  const figure = await showDrawing(page, "content of a table cell");
  const slot = figure.getByRole("switch", { name: "In a slot" });
  const result = figure.getByRole("status");
  const rows = figure.getByRole("row", { includeHidden: true });
  const getHeights = () =>
    rows.evaluateAll((elements) =>
      elements.map((row) => Math.round(row.getBoundingClientRect().height)),
    );
  // The text starts about as far from the side as its capitals from the top.
  const side = /^18(\.\d)?$/;
  const text = [side, /^1[78](\.\d)?$/];
  for (const { name, size, row } of [
    { name: "Icon", size: "16", row: "8px shorter" },
    // A badge is as tall as the line of text.
    { name: "Badge", size: "12", row: null },
    { name: "Icon button", size: "12", row: "8px taller" },
  ]) {
    await figure.getByRole("radio", { name, exact: true }).check();
    await slot.check();
    await expect(getLabels(figure)).toHaveText([...text, size, size]);
    await expect(result).toHaveText(
      `The slot moves the ${name.toLowerCase()} into the side padding: ${size}px from the side and ${size}px from the top.`,
    );
    const [textRow, slotRow] = await getHeights();
    expect(textRow).toBeGreaterThan(0);
    // Only the first row has a line under it, 3px at this scale.
    expect(Math.abs((textRow ?? 0) - (slotRow ?? 0))).toBeLessThanOrEqual(4);

    await slot.uncheck();
    await expect(getLabels(figure)).toHaveText([...text, side, /^12(\.\d)?$/]);
    await expect(result).toHaveText(
      new RegExp(
        `starts where the text does: 18(\\.\\d)?px from the side, but 12(\\.\\d)?px from the top\\.${row ? ` The row is also ${row} than the one with text\\.` : ""}$`,
      ),
    );
  }
});

test("the column drawing shows when the table starts to scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const figure = await showDrawing(page, "widths of the columns");
  const width = figure.getByRole("slider", { name: "Width of the table" });
  const result = figure.getByRole("status");
  const labels = getLabels(figure);
  const getHiddenWidth = () =>
    figure
      .locator(".ui-table-scroller")
      .evaluate((element) => element.scrollWidth - element.clientWidth);

  await width.fill("600");
  await expect(result).toContainText("as wide as their text");
  expect(await getHiddenWidth()).toBe(0);
  const [date, , amount] = await labels.allTextContents();

  // Only the description gets narrower.
  await width.fill("400");
  await expect(result).toContainText("as wide as their text");
  await expect(labels).toHaveText([date ?? "", /^\d+$/, amount ?? ""]);
  expect(await getHiddenWidth()).toBe(0);
  // No date and no description breaks into two lines.
  const heights = await figure
    .getByRole("row")
    .evaluateAll((rows) =>
      rows.map((row) => row.getBoundingClientRect().height),
    );
  expect(heights).toHaveLength(4);
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2);

  await width.fill("240");
  await expect(result).toContainText("stops at its minimum width");
  await expect(labels).toHaveText([date ?? "", "140", amount ?? ""]);
  const hidden = await getHiddenWidth();
  expect(hidden).toBeGreaterThan(0);
  await expect(result).toContainText(`${hidden}px of it are out of view`);
});

test("the card drawing shows where the text of the table starts", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/table/");
  const figure = await showDrawing(page, "table in a card");
  const result = figure.getByRole("status");

  await expect(getLabels(figure)).toHaveText([/^18(\.\d)?$/, "title"]);
  await expect(result).toContainText("after the title");
  const start = await getStarts(figure);
  expect(start.title).not.toBeNull();
  expect(start.table).toBeCloseTo(start.title ?? 0, 0);

  await figure.getByRole("radio", { name: "No gutter" }).check();
  await expect(getLabels(figure)).toHaveText(["title"]);
  await expect(result).toContainText("no room for its focus ring");
  const none = await getStarts(figure);
  expect(none.text).toBeCloseTo(none.title ?? 0, 0);
  expect(none.table).toBeCloseTo(none.title ?? 0, 0);

  await figure.getByRole("radio", { name: "Cover the card" }).check();
  await expect(result).toContainText("from one edge of the card to the other");
  const cover = await getStarts(figure);
  expect(cover.text).toBeCloseTo(cover.title ?? 0, 0);
  expect(cover.card).not.toBeNull();
  expect(cover.table).toBeCloseTo(cover.card ?? 0, 0);
});

for (const fontSize of [16, 20]) {
  test(`the table drawings have room for their values at 320px with a font size of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, "/react/recipes/table/");
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });

    const cell = await showDrawing(page, "content of a table cell");
    for (const name of ["Icon", "Badge", "Icon button"]) {
      await cell.getByRole("radio", { name, exact: true }).check();
      await expectReadableLabels(page, cell, 4);
    }
    await cell.getByRole("switch", { name: "In a slot" }).uncheck();
    await expectReadableLabels(page, cell, 4);

    const columns = await showDrawing(page, "widths of the columns");
    const width = columns.getByRole("slider", { name: "Width of the table" });
    for (const key of ["Home", "End"]) {
      await width.press(key);
      await expectReadableLabels(page, columns, 3);
    }

    const card = await showDrawing(page, "table in a card");
    await expectReadableLabels(page, card, 2);
    for (const name of ["No gutter", "Cover the card"]) {
      await card.getByRole("radio", { name }).check();
      await expectReadableLabels(page, card, 1);
    }
  });
}

/** Reads the boxes of the outlines of a drawing, rounded, on the page. */
function getOutlines(figure: Locator) {
  return figure.locator("svg rect").evaluateAll((outlines) =>
    outlines.map((outline) => {
      const { x, y, width, height } = outline.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    }),
  );
}

for (const [width, fontSize] of [
  [1280, 16],
  // The lines need a second row here.
  [900, 16],
  [320, 16],
  [320, 20],
  [320, 24],
] as const) {
  test(`the headers drawing marks the headers of the cell at ${width}px with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/table/");
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showHeardDrawing(page, "headers of a table cell");
    const result = figure.getByRole("status");
    const sort = figure.getByRole("button", { name: "Files" });
    const files = figure.getByRole("columnheader", { name: "Files" });
    const getHeight = () =>
      figure.evaluate((element) => element.getBoundingClientRect().height);
    const expectMarked = async (name: string, count: string) => {
      const row = figure.getByRole("row").filter({ hasText: name });
      const member = row.getByRole("rowheader");
      const cell = row.getByRole("cell", { name: count });
      await expect
        .poll(async () => {
          const boxes = await Promise.all(
            [files, member, cell].map((locator) => locator.boundingBox()),
          );
          const outlines = await getOutlines(figure);
          return boxes.map((box, index) => {
            const outline = outlines[index];
            if (!box || !outline) return false;
            const values = [box.x, box.y, box.width, box.height];
            return values.every(
              (value, side) => Math.abs(value - (outline[side] ?? 0)) <= 2,
            );
          });
        })
        .toEqual([true, true, true]);
    };

    await expect(result).toContainText("says what 8 is", { timeout: 15_000 });
    await expectMarked("Omar", "8");
    const lines = [
      ["Files", "column header", "sorted descending"],
      ["Omar", "row header"],
      ["8", "cell"],
    ];
    await expect.poll(() => getHeard(figure)).toEqual(lines);
    const omar = figure.getByRole("row").filter({ hasText: "Omar" });
    const parts = [files, omar.getByRole("rowheader"), omar.getByRole("cell")];
    for (const [index, part] of parts.entries()) {
      await expectBrowserHeard(part, lines[index] ?? []);
    }
    const height = await getHeight();

    await figure.getByRole("radio", { name: "Maya" }).check();
    await expect(result).toContainText("says what 12 is");
    await expectMarked("Maya", "12");

    // The marks follow the cell when its row moves.
    await sort.click();
    await expect(figure.getByRole("row").last()).toContainText("Maya");
    await expectMarked("Maya", "12");
    await expect
      .poll(async () => (await getHeard(figure))[0])
      .toEqual(["Files", "column header", "sorted ascending"]);
    expect(await getHeight()).toBe(height);

    await figure.getByRole("switch", { name: "header" }).uncheck();
    await expect(result).toContainText("nothing says whose files they are");
    await expect.poll(() => getOutlines(figure)).toHaveLength(2);
    await expect
      .poll(async () => (await getHeard(figure)).slice(1))
      .toEqual([["12", "cell"]]);
    await expect(figure.getByRole("rowheader")).toHaveCount(0);
    expect(await getHeight()).toBe(height);
  });
}
