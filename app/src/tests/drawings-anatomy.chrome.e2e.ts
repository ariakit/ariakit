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
import {
  flushFrames,
  gotoAndSettle,
  waitForIslands,
} from "#app/test-utils/preview.ts";
import { getLabelProblems, getLabels } from "./drawings.e2e-helper.ts";

const paths = [
  "components/checkbox",
  "components/combobox",
  "components/composite",
  "components/dialog",
  "components/disclosure",
  "components/form",
  "components/hovercard",
  "components/menu",
  "components/menubar",
  "components/popover",
  "components/radio",
  "components/select",
  "components/tab",
  "components/toolbar",
  "components/tooltip",
  "recipes/app-shell",
  "recipes/badge",
  "recipes/blockquote",
  "recipes/breadcrumb",
  "recipes/button",
  "recipes/carousel",
  "recipes/checkbox",
  "recipes/combobox",
  "recipes/copy-button",
  "recipes/dialog",
  "recipes/list",
  "recipes/navigation",
  "recipes/radio",
  "recipes/select",
  "recipes/skeleton",
  "recipes/slider",
  "recipes/table",
  "recipes/table-of-contents",
  "recipes/tabs",
  "recipes/text-field",
  "recipes/toggle-button",
  "recipes/tooltip",
];

/** The pages with long names, which a stage of 608px has no room for. */
const largePaths = [
  "recipes/app-shell",
  "recipes/checkbox",
  "recipes/combobox",
];

/** The pages whose picture has an open popup, by the name of the page. */
const popups = [
  { title: "Combobox", path: "components/combobox" },
  { title: "Dialog", path: "components/dialog" },
  { title: "Hovercard", path: "components/hovercard" },
  { title: "Menu", path: "components/menu" },
  { title: "Menubar", path: "components/menubar" },
  { title: "Popover", path: "components/popover" },
  { title: "Select", path: "components/select" },
  { title: "Tooltip", path: "components/tooltip" },
  { title: "Combobox", path: "recipes/combobox" },
  { title: "Dialog", path: "recipes/dialog" },
  { title: "Select", path: "recipes/select" },
  { title: "Tooltip", path: "recipes/tooltip" },
];

function getAnatomy(page: Page) {
  return page.getByRole("figure", { name: /^The parts of/ });
}

/** Scrolls to the anatomy drawing, and waits until it measured its parts. */
async function showAnatomy(page: Page) {
  const figure = getAnatomy(page);
  await figure.scrollIntoViewIfNeeded();
  // The element of a part shows once the drawing measured it. The script loads
  // at the same time as the examples near it, as in showDrawing.
  await expect(figure.getByRole("tabpanel")).toContainText(/<\w|No element/, {
    timeout: 15_000,
  });
  return figure;
}

/** Finds the names, also the ones that are hidden and so have no role. */
function getNames(figure: Locator) {
  return figure.locator("[data-name]");
}

/** Finds the numbers that take the place of the names on a narrow stage. */
function getNumbers(figure: Locator) {
  return figure.locator("[aria-hidden] > span.rounded-full");
}

/** Finds names that break into several lines, because they have no room. */
function getBrokenNames(figure: Locator) {
  return getNames(figure).evaluateAll((names) =>
    names
      .filter((name) => {
        const range = document.createRange();
        // The number before the name is in a box of its own.
        range.selectNodeContents(name.lastElementChild ?? name);
        const lines = Array.from(range.getClientRects(), (rect) =>
          Math.round(rect.top),
        );
        return new Set(lines).size !== 1;
      })
      .map((name) => name.textContent),
  );
}

/** Selects each part, and checks that no label is cut off or covered. */
async function expectFittingLabels(page: Page, figure: Locator) {
  // A part that is out of view in a row that scrolls has no number.
  const labels = getNames(figure)
    .or(getNumbers(figure))
    .or(getLabels(figure))
    .filter({ visible: true });
  const count = await getNames(figure).count();
  expect(count).toBeGreaterThan(2);
  // A name is hidden until the drawing measures its place.
  await expect(getNames(figure).filter({ visible: true })).toHaveCount(count);
  expect(await getBrokenNames(figure)).toEqual([]);
  const selected = figure.getByRole("tab", { selected: true });
  await selected.press("Home");
  const visited = new Set<string>();
  for (let i = 0; i < count; i++) {
    await expect(getNames(figure).nth(i)).toBeFocused();
    // The labels follow the selection on the next frame.
    await flushFrames(page);
    const name = (await selected.textContent()) ?? "";
    visited.add(name);
    const problems = await getLabelProblems(labels);
    expect(problems, `labels with ${name} selected`).toEqual([]);
    await page.keyboard.press("ArrowDown");
  }
  expect(visited.size).toBe(count);
}

for (const path of paths) {
  test(`the anatomy of ${path} fits at each width`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, `/react/${path}/`);
    const island = page.locator("astro-island[ssr]", {
      has: getAnatomy(page),
    });
    // The drawing hydrates only when it's in view.
    await expect(island).toHaveCount(1);
    const getHeight = () =>
      getAnatomy(page).evaluate((element) => element.clientHeight);
    const serverHeight = await getHeight();

    const figure = await showAnatomy(page);
    await expect(getNumbers(figure).first()).toBeVisible();
    // Otherwise, the text below moves while people read it.
    expect(await getHeight()).toBe(serverHeight);
    await expectFittingLabels(page, figure);

    // The names can be in several columns here.
    for (const width of [390, 600]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(getNames(figure).first()).toBeVisible();
      expect(await getBrokenNames(figure), `names at ${width}px`).toEqual([]);
    }

    // The lines are shorter in the window of a small laptop.
    for (const width of [1280, 1366, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      const hasNumbers = width === 1280 && largePaths.includes(path);
      const count = hasNumbers ? await getNames(figure).count() : 0;
      // The sidebar of the site comes in and moves the page, and a drawing
      // measures its parts only when it's in view.
      await expect(async () => {
        await figure.evaluate((element) => element.scrollIntoView());
        await expect(getNumbers(figure)).toHaveCount(count, { timeout: 500 });
      }).toPass({ timeout: 10_000 });
      await expectFittingLabels(page, figure);
    }
  });
}

for (const { title, path } of popups) {
  test(`the popup in the anatomy of ${path} leaves the focus and the Escape key to the site`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 600, height: 800 });
    await gotoAndSettle(page, `/react/${path}/`);
    const button = page.getByRole("button", { name: `Menu, ${title}` });
    // A click before the page hydrates is lost.
    await waitForIslands(page.locator("header", { has: button }));
    await button.click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    const link = menu.getByRole("link").first();
    await expect(link).toBeVisible();
    await link.focus();
    // The popup in the picture opens now, while the focus is in the menu.
    await showAnatomy(page);
    await expect(link).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });
}

test("the names of an anatomy drawing fit with a larger browser font", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/components/combobox/");
  await page.addStyleTag({ content: "html { font-size: 20px !important }" });
  const figure = await showAnatomy(page);
  await expectFittingLabels(page, figure);
});

test("an anatomy drawing names the parts that forced colors hide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ forcedColors: "active" });
  await gotoAndSettle(page, "/react/recipes/slider/");
  const figure = await showAnatomy(page);
  // The browser draws the track and the thumb by itself.
  await expect(figure.locator("[data-part=SliderTrack]")).toBeHidden();
  await expectFittingLabels(page, figure);
  await figure.getByRole("tab", { name: "SliderTrack" }).click();
  await expect(figure.getByRole("term").first()).toHaveText("$thickness");
  await expect(getLabels(figure)).toHaveCount(0);
});

test("an anatomy drawing shows what the props of a part set", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/combobox/");
  const figure = await showAnatomy(page);
  const panel = figure.getByRole("tabpanel");
  await expect(panel).toContainText('<div role="listbox">');
  await expect(getLabels(figure)).toHaveText(["gutter 8px", "sameWidth 270px"]);
  // The stage is a picture, so the text has the values too.
  await expect(panel.getByRole("term")).toContainText([
    "gutter8px",
    "sameWidth270px",
  ]);
  await figure.getByRole("tab", { name: "ComboboxProvider" }).click();
  await expect(panel).toContainText("No element");
  await expect(getLabels(figure)).toHaveCount(0);
});

test("the keyboard and the picture select a part of an anatomy drawing", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const figure = await showAnatomy(page);
  const panel = figure.getByRole("tabpanel");
  const getTab = (name: string) =>
    figure.getByRole("tab", { name, exact: true });
  await getTab("Dialog").focus();
  await page.keyboard.press("ArrowDown");
  await expect(getTab("DialogHeader")).toBeFocused();
  await expect(panel).toContainText("The row at the top.");
  const height = await figure.evaluate((element) => element.clientHeight);

  // The component is a picture, so it can't get the focus or the click.
  const dismiss = await figure.getByText("Got it").boundingBox();
  if (!dismiss) throw new Error("The picture has no button");
  await page.mouse.click(dismiss.x + 2, dismiss.y + 2);
  await expect(getTab("DialogDismiss")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(panel).toContainText("Any other button that closes the dialog");
  await expect(figure.getByText("Got it")).toBeVisible();
  await expect(figure.getByRole("dialog")).toHaveCount(0);
  // Each part keeps room for the longest text, so nothing below moves.
  expect(await figure.evaluate((element) => element.clientHeight)).toBe(height);
});
