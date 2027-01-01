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

// Without room for scrollbars, as in this browser, a row in the table of
// contents of this page breaks and unbreaks in each frame at 720px, the default
// height. The frames then take so long that the tests can time out.
test.use({ viewport: { width: 1280, height: 900 } });

/** Reads the centers of the marker and of the lines in the first row. */
function getCenters(figure: Locator) {
  return figure
    .getByRole("listitem")
    .first()
    .evaluate((row) => {
      const getCenter = (first?: Element | null, last = first) => {
        if (!first || !last) return null;
        const { top } = first.getBoundingClientRect();
        return (top + last.getBoundingClientRect().bottom) / 2;
      };
      const [first, second] = row.querySelectorAll("p");
      return {
        marker: getCenter(row.querySelector(".ui-list-item-marker")),
        oneLine: getCenter(first),
        twoLines: getCenter(first, second),
      };
    });
}

test("the marker drawing keeps the marker on the center of its lines", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/list/");
  const figure = await showDrawing(page, "place of a marker");
  const size = figure.getByRole("slider", { name: "Size of the marker" });
  const result = figure.getByRole("status");

  for (const { name, lines, cases } of [
    {
      name: "One line",
      lines: "oneLine",
      cases: [
        { size: "24", labels: ["12"], text: "fits in the first line" },
        { size: "25", labels: ["12"], text: "adds 0.5px above and below" },
        { size: "40", labels: ["12", "8"], text: "adds 8px above and below" },
        { size: "64", labels: ["12", "20"], text: "adds 20px above and below" },
      ],
    },
    {
      name: "Two lines",
      lines: "twoLines",
      cases: [
        { size: "20", labels: ["12"], text: "fits in the first two lines" },
        { size: "64", labels: ["12", "8"], text: "adds 8px above and below" },
      ],
    },
  ] as const) {
    await figure.getByRole("radio", { name }).check();
    for (const { size: value, labels, text } of cases) {
      await size.fill(value);
      await expect(getLabels(figure)).toHaveText(labels);
      await expect(result).toContainText(text);
      const centers = await getCenters(figure);
      const center = centers[lines];
      if (center == null || centers.marker == null) {
        throw new Error("The row has no marker or no text");
      }
      // Half a pixel of the page is one pixel at this scale.
      expect(Math.abs(centers.marker - center)).toBeLessThanOrEqual(1);
    }
  }
});

test("the guide drawing outlines the row that draws each piece", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/list/");
  const figure = await showDrawing(page, "guide of a list");
  const pieces = figure.getByRole("group", { name: "Pieces of the guide" });
  // The name of a button starts with the name of its piece.
  const getPiece = (name: string) =>
    pieces.getByRole("button", { name: new RegExp(`^${name}`) });

  await expect(getPiece("Gap")).toHaveAttribute("aria-pressed", "true");
  await expect(getLabels(figure)).toHaveText(["4", "4"]);
  await expect(figure.getByText("4px", { exact: true })).toBeVisible();

  // The rows are in the outlines, which have dashes.
  const getOutlinedText = () =>
    figure.evaluate((element) => {
      const outline = element
        .querySelector("svg rect[stroke-dasharray]")
        ?.getBoundingClientRect();
      if (!outline) return null;
      const row = [...element.querySelectorAll("li")].find((item) => {
        const box = item.getBoundingClientRect();
        // The outline is half a pixel inside the box on each side.
        return (
          Math.abs(box.top - outline.top) < 2 &&
          Math.abs(box.height - outline.height) < 2
        );
      });
      return row?.textContent ?? "no row";
    });
  for (const { name, row } of [
    { name: "Line", row: "Fix a typo" },
    { name: "Out of the parent", row: "Add a switch" },
    { name: "Back to the parent", row: "Add colors" },
  ]) {
    await getPiece(name).click();
    await expect(getPiece(name)).toHaveAttribute("aria-pressed", "true");
    await expect.poll(getOutlinedText).toBe(row);
  }
});

/** Measures how much room the last row has above the end of its drawing. */
function getSpaceBelowRows(figure: Locator) {
  return figure.evaluate((element) => {
    const row = [...element.querySelectorAll("li")].at(-1);
    // A row can end after its text, so the text counts.
    const text = [...(row?.querySelectorAll("p") ?? [])].at(-1) ?? row;
    const drawing = element.firstElementChild;
    if (!text || !drawing) return null;
    return (
      drawing.getBoundingClientRect().bottom -
      text.getBoundingClientRect().bottom
    );
  });
}

for (const fontSize of [16, 20]) {
  test(`the list drawings have room for their values at 320px with a font size of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, "/react/recipes/list/");
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });

    const marker = await showDrawing(page, "place of a marker");
    const size = marker.getByRole("slider", { name: "Size of the marker" });
    for (const name of ["One line", "Two lines"]) {
      await marker.getByRole("radio", { name }).check();
      await size.press("Home");
      await expectReadableLabels(page, marker, 1);
      await size.press("End");
      await expectReadableLabels(page, marker, 2);
      expect(await getSpaceBelowRows(marker)).toBeGreaterThan(10);
    }

    const guide = await showDrawing(page, "guide of a list");
    await expectReadableLabels(page, guide, 2);
    // A row that wraps would push the last one out of the drawing.
    expect(await getSpaceBelowRows(guide)).toBeGreaterThan(0);
  });
}

test("the list drawing says what the browser gives for each row", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/list/");
  const figure = await showHeardDrawing(page, "What a screen reader reads");
  const images = figure.getByRole("img");
  // The marker with an icon isn't an image for a screen reader.
  await expect(images).toHaveCount(2);
  const getText = (text: string) =>
    figure.locator("[data-part=text]").filter({ hasText: text });
  const lines = [
    { element: images.nth(0), heard: ["Checked", "image"] },
    { element: getText("Run the tests"), heard: ["Run the tests", "text"] },
    {
      element: images.nth(1),
      heard: ["Unchecked", "image", "40% complete"],
    },
    { element: getText("Build the app"), heard: ["Build the app", "text"] },
    { element: getText("Publish it"), heard: ["Publish it", "text"] },
  ];
  expect(await getHeard(figure)).toEqual(lines.map(({ heard }) => heard));
  for (const { element, heard } of lines) {
    await expectBrowserHeard(element, heard);
  }
});

test("the rows of the list drawing fit on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await gotoAndSettle(page, "/react/recipes/list/");
  const figure = await showHeardDrawing(page, "What a screen reader reads");
  const parts = figure.locator("[data-heard]:visible, [data-part=text], p");
  await expect(parts).toHaveCount(11);
  for (const part of await parts.all()) {
    const box = await part.boundingBox();
    if (!box) throw new Error("The part doesn't show");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
});
