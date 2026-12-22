import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  largestStyleRecalculation,
  totalStyleRecalculation,
} from "#app/test-utils/style.ts";
import { countLoadingNearViewport } from "./preview-grid.e2e-helper.ts";

const getBox = (locator: Locator) =>
  locator.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height };
  });

test("gallery tiles in a row share its height", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1400 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  // An example can name its own region like its tile, and the tile region comes
  // first.
  const getTile = (title: string) =>
    page.getByRole("region", { name: title }).first();
  const article = getTile("Paragraph Lines");
  await article.scrollIntoViewIfNeeded();
  await expect(article.getByRole("status")).toHaveText("Article loaded");
  // Each pair shares a row, and the shorter example doesn't make its tile
  // shorter.
  for (const [first, second] of [
    ["Skeleton", "Timing"],
    ["Static Shapes", "Paragraph Lines"],
  ] as const) {
    const firstBox = await getBox(getTile(first));
    const secondBox = await getBox(getTile(second));
    expect(firstBox.top).toBeCloseTo(secondBox.top, 0);
    expect(firstBox.height).toBeCloseTo(secondBox.height, 0);
    // A tile is at least as tall as it is wide, up to 32rem.
    expect(firstBox.height).toBeGreaterThanOrEqual(
      Math.min(firstBox.width, 32 * 16) - 1,
    );
  }
});

test("a gallery browser tile fills its tile below the bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1400 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const nextjs = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const router = page.getByRole("region", { name: "Tabs with React Router" });
  await nextjs.scrollIntoViewIfNeeded();
  const nextjsBox = await getBox(nextjs);
  const routerBox = await getBox(router);
  expect(nextjsBox.width).toBeCloseTo(routerBox.width, 0);
  expect(nextjsBox.top).toBeCloseTo(routerBox.top, 0);
  expect(nextjsBox.height).toBeCloseTo(routerBox.height, 0);
  // The frame reaches the bottom of the tile, past the 18rem that the example
  // asks for in its preview.json.
  const iframe = page.locator(
    'iframe[title="Tabs with the Next.js App Router"]',
  );
  const frameBox = await getBox(iframe);
  expect(frameBox.top + frameBox.height).toBeCloseTo(
    nextjsBox.top + nextjsBox.height,
    0,
  );
  expect(frameBox.height).toBeGreaterThan(18 * 16);
});

// Returns the place of each element relative to all of them: its row, and its
// start and size in percent of the width they span.
function getPlaces(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((elements) => {
    const boxes = elements.map((element) => element.getBoundingClientRect());
    const left = Math.min(...boxes.map((box) => box.left));
    const right = Math.max(...boxes.map((box) => box.right));
    const tops = [...new Set(boxes.map((box) => Math.round(box.top)))];
    return boxes.map((box) => ({
      row: tops.indexOf(Math.round(box.top)),
      start: Math.round(((box.left - left) / (right - left)) * 100),
      size: Math.round((box.width / (right - left)) * 100),
    }));
  });
}

// The table of contents and the gallery are in different containers, so the map
// reads the column count from the width of the shell and the open sidebars.
for (const [width, navigation] of [
  [1600, true],
  [1600, false],
  [2560, true],
] as const) {
  test(`the tile map copies the gallery grid at ${width}px with the navigation ${navigation ? "open" : "closed"}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await gotoAndSettle(page, "/react/recipes/navigation/");
    if (!navigation) {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
      await expect(page.getByRole("navigation", { name: "Site" })).toBeHidden();
    }
    const tiles = await getPlaces(page, ".preview-grid > section");
    const cells = await getPlaces(page, "[data-tile-map] > li > a");
    expect(cells).toEqual(tiles);
    // More than one column, so the map has places to copy.
    expect(new Set(tiles.map((tile) => tile.start)).size).toBeGreaterThan(1);
  });
}

// The map is in a sidebar panel, a size container whose size stays the same
// when only the shell resizes, and Chrome then keeps the old column count of
// the map unless a value that the map inherits changes. With the navigation
// open, the gallery has 3 columns at 1900px and 4 at 2400px.
test("the tile map follows the gallery grid when the window resizes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1900, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  await expect(page.getByRole("navigation", { name: "Site" })).toBeVisible();
  const getColumns = async (selector: string) => {
    const places = await getPlaces(page, selector);
    return new Set(places.map((place) => place.start)).size;
  };
  await expect.poll(() => getColumns(".preview-grid > section")).toBe(3);
  await expect.poll(() => getColumns("[data-tile-map] > li > a")).toBe(3);
  await page.setViewportSize({ width: 2400, height: 1000 });
  await expect.poll(() => getColumns(".preview-grid > section")).toBe(4);
  const tiles = await getPlaces(page, ".preview-grid > section");
  await expect
    .poll(() => getPlaces(page, "[data-tile-map] > li > a"))
    .toEqual(tiles);
});

async function getSurface(page: Page, title: string) {
  return page
    .locator("[data-tile-map] > li > a")
    .filter({ hasText: title })
    .evaluate((element) => getComputedStyle(element).backgroundColor);
}

test("the tile map lights the row of the current tile", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  // The link scrolls to the tile, which shares its row with the next one.
  await toc.getByRole("link", { name: /^\d+ Progress Tracking$/ }).click();
  await expect(
    toc.getByRole("link", { name: /^\d+ Progress Tracking$/ }),
  ).toHaveAttribute("aria-current", "location");
  const current = await getSurface(page, "Progress Tracking");
  expect(await getSurface(page, "Shortcut Hints")).toBe(current);
  expect(await getSurface(page, "Accordion Sections")).not.toBe(current);
  expect(await getSurface(page, "Top Bar")).not.toBe(current);
});

// The gallery reads the open sidebars from the parts of the shell, not with a
// :has() on the sidebars, which Chrome would restyle all of when a sidebar
// opens or closes.
test("keeps the table of contents styles cached when the site navigation closes and opens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  // Preview cards near the viewport hydrate and load their frames after the
  // page loads, which restyles the page. The trace must have only the work of
  // the toggle.
  await expect.poll(() => countLoadingNearViewport(page)).toBe(0);
  const sidebar = page.getByRole("navigation", { name: "Site" });
  const limit = await page
    .getByRole("navigation", { name: "On this page" })
    .locator("*")
    .count();
  // A query by role reads the styles of all elements, which makes the browser
  // style the skipped examples, so the trace has only elements found before it.
  await using toggleElement = await page
    .getByRole("button", { name: "Toggle navigation" })
    .elementHandle();
  await using sidebarElement = await sidebar.elementHandle();
  // The panel hides when its fold ends, so the action waits for it, and the
  // trace has every frame of the fold.
  const closing = await largestStyleRecalculation(page, async () => {
    await toggleElement.click();
    await sidebarElement.waitForElementState("hidden");
  });
  const opening = await largestStyleRecalculation(page, () =>
    toggleElement.click(),
  );
  await expect(sidebar).toBeVisible();
  expect(closing).toBeLessThan(limit);
  expect(opening).toBeLessThan(limit);
});

// The browser skips the examples away from the screen. A script that reads
// their styles, as the one that keeps the widths of inline examples can, makes
// the browser style them again: about 3900 elements, against 2300 without it.
test("loads a page without styling the examples away from the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const count = await totalStyleRecalculation(page, () =>
    gotoAndSettle(page, "/react/recipes/navigation/"),
  );
  expect(count).toBeLessThan(3000);
  const example = page.locator("[data-preview-inline]").last();
  const isSkipped = () =>
    example.evaluate(
      (element) => !element.checkVisibility({ contentVisibilityAuto: true }),
    );
  expect(await isSkipped()).toBe(true);
  // The example renders once it comes near the screen.
  await example.scrollIntoViewIfNeeded();
  await expect.poll(isSkipped).toBe(false);
});

// The first example of each gallery row at 1600px, and then the first section
// after the gallery. A cell of the tile map is named by its number and its
// title.
const tocSteps = [
  { id: "disabled", link: /^\d+ Disabled Action$/ },
  { id: "sidebar", link: /^\d+ Collapsed Sidebar$/ },
  { id: "copy", link: /^\d+ Copy Feedback$/ },
  { id: "exact-timestamp", link: /^\d+ Exact Timestamp$/ },
  { id: "appearance", link: /^\d+ Colors and Shapes$/ },
  { id: "overview", link: "Overview" },
];

function scrollToSection(page: Page, id: string) {
  return page.evaluate((id) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, id);
}

// When aria-current moves, Chrome restyles each item around the link that
// anchors a :has() before the last compound of a selector, with the rows inside
// it. So the guide and the tile map read classes and attributes there.
test("keeps the table of contents styles cached when the current link moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  // The bar of the table of contents glides to the new rows on each frame,
  // which would add its pieces to the restyle of the current link.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const toc = page.getByRole("navigation", { name: "On this page" });
  // The table of contents is an island, which marks a current link once it
  // hydrates.
  const current = toc.locator("[aria-current]");
  await expect(current).toHaveCount(1);
  const firstHref = await current.getAttribute("href");
  // Each section loads its previews before the steps measure, so the trace has
  // only the work of the scroll.
  for (const step of tocSteps) {
    await scrollToSection(page, step.id);
    await expect.poll(() => countLoadingNearViewport(page)).toBe(0);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(current).toHaveAttribute("href", `${firstHref}`);
  const limit = await toc.locator("*").count();
  for (const step of tocSteps) {
    const count = await largestStyleRecalculation(page, async () => {
      await scrollToSection(page, step.id);
      await expect(toc.getByRole("link", { name: step.link })).toHaveAttribute(
        "aria-current",
        "location",
      );
    });
    expect(count).toBeLessThan(limit);
  }
});
