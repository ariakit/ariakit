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
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/table-of-contents/";
const name = "An article and its table of contents";
const titles = [
  "Intro",
  "Install",
  "Usage",
  "Basic",
  "Custom",
  "Styles",
  "Tests",
  "Help",
];

/**
 * Scrolls the article to each place, and reads what the drawing shows there. It
 * all runs in the page, because a call for each place takes too long.
 */
function readDrawing(figure: Locator, places: number[]) {
  return figure.evaluate(async (element, places) => {
    const article = element.querySelector("[data-part=article]");
    const tag = element.querySelector("[aria-hidden] > span.w-max");
    if (!article || !tag) throw new Error("The drawing doesn't show");
    const headings = [...article.querySelectorAll("[id]")];
    const links = [...element.querySelectorAll(".ui-toc a")];

    const read = () => {
      const box = article.getBoundingClientRect();
      const tagBox = tag.getBoundingClientRect();
      const line = (tagBox.top + tagBox.bottom) / 2;
      const tops = headings.map((heading) => {
        return heading.getBoundingClientRect().top;
      });
      const above = tops.findLastIndex((top) => top <= line);
      const first = links.findIndex((link) => {
        return link.hasAttribute("data-range-start");
      });
      const last = links.findIndex((link) => {
        return link.hasAttribute("data-range-end");
      });
      return {
        current: links.find((link) => link.ariaCurrent)?.textContent,
        above: headings[above]?.textContent,
        caption: element.querySelector("[role=status]")?.textContent,
        // From the line to the closest heading.
        distance: Math.min(...tops.map((top) => Math.abs(top - line))),
        rows: last - first + 1,
        onScreen: tops.filter((top, index) => {
          const end = tops[index + 1] ?? box.bottom;
          return top < box.bottom && end > box.top;
        }).length,
      };
    };

    const drawings: ReturnType<typeof read>[] = [];
    for (const top of places) {
      article.scrollTo({ top, behavior: "instant" });
      // The scroll, the table of contents, the marks, and the caption follow
      // each other, with up to a frame for each. No state tells when the last
      // one is done.
      for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      drawings.push(read());
    }
    return drawings;
  }, places);
}

// The drawing follows a copy of the rule of `Toc`, so this compares the two.
test("the line of the drawing is where a heading makes its link current", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const scrolled = figure.getByRole("slider", { name: "Scrolled" });
  const max = Number(await scrolled.getAttribute("max"));
  expect(max).toBeGreaterThan(400);
  const places = Array.from({ length: Math.ceil(max / 15) }, (_, i) => i * 15);
  const seen = new Set<string | null | undefined>();
  for (const [index, drawing] of (
    await readDrawing(figure, [...places, max])
  ).entries()) {
    // `Toc` allows a pixel, and the drawing rounds its marks.
    if (drawing.distance < 3) continue;
    expect(drawing.current, `place ${index}`).toBe(drawing.above);
    expect(drawing.caption).toContain(`The line is in “${drawing.above}”`);
    seen.add(drawing.current);
  }
  expect([...seen]).toEqual(titles);
});

test("the bar of the drawing covers the sections on the screen", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const scrolled = figure.getByRole("slider", { name: "Scrolled" });
  const result = figure.getByRole("status");
  await expect(result).toHaveText(
    "The line is in “Intro”, so its link is current. The bar covers 2 rows, for the sections on the screen.",
  );
  await scrolled.press("End");
  await expect(result).toHaveText(
    "The line is in “Help”, so its link is current. The bar covers 3 rows, for the sections on the screen. The end of the article is near, so the line moves down, and the last sections get their turn.",
  );
  const max = Number(await scrolled.getAttribute("max"));
  const [drawing] = await readDrawing(figure, [max]);
  expect(drawing?.rows).toBe(3);
  expect(drawing?.onScreen).toBe(3);
});

test("a link of the drawing scrolls only the article", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const result = figure.getByRole("status");
  const url = page.url();
  const pageTop = await page.evaluate(() => window.scrollY);
  for (const title of ["Help", "Custom", "Intro"]) {
    const link = figure.getByRole("link", { name: title });
    await link.click();
    await expect(result).toContainText(`The line is in “${title}”`);
    await expect(link).toHaveAttribute("aria-current", "location");
  }
  expect(page.url()).toBe(url);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageTop);
});

for (const fontSize of [16, 20]) {
  test(`the drawing of the table of contents fits on a narrow screen with a font of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, name);
    const scrolled = figure.getByRole("slider", { name: "Scrolled" });
    const article = figure.getByRole("group", { name: "Scrollable article" });
    for (const key of ["Home", "End"]) {
      await scrolled.press(key);
      await expectReadableLabels(page, figure, 1);
      const hidden = await article.evaluate((element) => {
        return element.scrollWidth - element.clientWidth;
      });
      expect(hidden).toBe(0);
    }
  });
}
