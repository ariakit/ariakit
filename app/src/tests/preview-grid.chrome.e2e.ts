import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { PREVIEW_FRAME_MARGIN } from "#app/lib/preview-frames.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { largestStyleRecalculation } from "#app/test-utils/style.ts";
import { openContents } from "./contents.e2e-helper.ts";

const getBox = (locator: Locator) =>
  locator.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height };
  });

test("gallery tiles in a row share its height", async ({ page }) => {
  await page.setViewportSize({ width: 1724, height: 1400 });
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  // An example can name its own region like its tile, and the tile region comes
  // first.
  const getTile = (title: string) =>
    page.getByRole("region", { name: title }).first();
  const article = getTile("Paragraph Lines");
  await article.scrollIntoViewIfNeeded();
  // The bar of the card has a status of its own.
  const status = article.locator("[data-preview-stage]").getByRole("status");
  await expect(status).toHaveText("Article loaded");
  // Each pair shares a row, and the shorter example doesn't make its tile
  // shorter.
  for (const [first, second] of [
    ["Skeleton", "Timing"],
    ["Reload on Filter", "Paragraph Lines"],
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

// The gallery picks its rows from the width of the shell, less what is beside
// the gallery. The sidebars show from 896px, so a window right below that has
// more room for the gallery than one right above it. The narrowest window with
// 2 tiles in a row is 1283px wide. The examples of this page are small, so as
// many of them as possible share a row.
for (const { width, columns } of [
  { width: 390, columns: 1 },
  { width: 880, columns: 1 },
  { width: 1280, columns: 1 },
  { width: 1283, columns: 2 },
  { width: 1440, columns: 2 },
  { width: 1724, columns: 3 },
  { width: 2400, columns: 4 },
]) {
  test(`gallery tiles take ${columns} columns at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await gotoAndSettle(page, "/react/recipes/avatar/");
    const getWidths = () =>
      page
        .locator(".preview-grid > section")
        .evaluateAll((tiles) =>
          tiles.map((tile) => tile.getBoundingClientRect().width),
        );
    const getColumns = async () => {
      const widths = await getWidths();
      const grid = await getBox(page.locator(".preview-grid"));
      return Math.round(grid.width / Math.min(...widths));
    };
    await expect.poll(getColumns).toBe(columns);
    // A column is never narrower than 27rem, except on a phone.
    if (columns === 1) return;
    expect(Math.min(...(await getWidths()))).toBeGreaterThanOrEqual(27 * 16);
  });
}

// Each example says in its preview.json how wide it looks best.
for (const { width, tiles } of [
  // Small cards take a tile of their own width, and not one of three.
  { width: 1724, tiles: ["Select All in a Table", "Filter Chips"] },
  { width: 2200, tiles: ["Select All in a Table", "Selection Limit"] },
]) {
  test(`examples get the width that they say at ${width}px: ${tiles.join(", ")}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await gotoAndSettle(page, "/react/recipes/checkbox/");
    const widths: Record<string, number> = {
      "Select All in a Table": 28,
      "Filter Chips": 26,
      "Selection Limit": 44,
    };
    for (const title of tiles) {
      const tile = page.getByRole("region", { name: title, exact: true });
      await tile.scrollIntoViewIfNeeded();
      // The card of the example is the element with the size that it asks for.
      const card = tile.locator("[data-preview-inline] .shadow-lg").first();
      await expect
        .poll(async () => (await getBox(card)).width)
        .toBe((widths[title] ?? 0) * 16);
    }
  });
}

test("a wide example shares its row with a narrower tile", async ({ page }) => {
  await page.setViewportSize({ width: 1724, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/checkbox/");
  const getTile = (title: string) =>
    page.getByRole("region", { name: title, exact: true });
  const wide = await getBox(getTile("Selection Limit"));
  const narrow = await getBox(getTile("Descriptions"));
  const grid = await getBox(page.locator(".preview-grid"));
  expect(narrow.top).toBe(wide.top);
  expect(wide.width).toBeGreaterThan(narrow.width);
  // Both fill the row, with the line between them.
  expect(wide.width + 1 + narrow.width).toBeCloseTo(grid.width, 0);
});

// The first example of each gallery row at 1600px, and then a section after the
// gallery.
const tocSteps = [
  { id: "filter-chips", link: "Filter Chips" },
  { id: "floating-check", link: "Floating Check" },
  { id: "card-badges", link: "Card Badges" },
  { id: "selection-limit", link: "Selection Limit" },
  { id: "descriptions", link: "Descriptions" },
  { id: "cards-without-marks", link: "Cards Without Marks" },
  { id: "switch", link: "13 Switch" },
  { id: "accessibility", link: "Accessibility" },
];

function scrollToSection(page: Page, id: string) {
  return page.evaluate((id) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, id);
}

// Counts the islands and preview frames near the viewport that still load.
// Preview cards hydrate and load their frames within PREVIEW_FRAME_MARGIN of
// the viewport, which restyles the page. An island with client:visible and no
// rootMargin, such as a drawing, hydrates only in the viewport.
function countLoadingNearViewport(page: Page) {
  return page.evaluate((margin) => {
    const islands = document.querySelectorAll("astro-island[ssr]");
    const frames = document.querySelectorAll(
      '[data-preview-card] [aria-busy="true"]',
    );
    const isNear = (element: Element, margin: number) => {
      const rect = element.getBoundingClientRect();
      if (rect.bottom < -margin) return false;
      return rect.top < window.innerHeight + margin;
    };
    const loadingIslands = Array.from(islands).filter((island) => {
      const onlyInViewport =
        island.getAttribute("client") === "visible" &&
        !island.getAttribute("opts")?.includes("rootMargin");
      // React puts a link that preloads each photo before the content.
      const content = island.querySelector(":scope > :not(link)") ?? island;
      return isNear(content, onlyInViewport ? 0 : margin);
    });
    const loadingFrames = Array.from(frames).filter((frame) =>
      isNear(frame, margin),
    );
    return loadingIslands.length + loadingFrames.length;
  }, Number.parseFloat(PREVIEW_FRAME_MARGIN));
}

// When aria-current moves, Chrome restyles each item around the link that
// anchors a :has() before the last compound of a selector, with the rows inside
// it. So the styles of the rows read classes and attributes there.
test("keeps the table of contents styles cached when the current link moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/checkbox/");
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

// The wipe starts as the pointer reaches the lines, so a long style pass there
// drops its first frames. An inherited property on the gallery, such as
// pointer-events, restyles everything in it.
test("wiping the gallery off the table of contents restyles only a few elements", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/checkbox/");
  await scrollToSection(page, "floating-check");
  await expect.poll(() => countLoadingNearViewport(page)).toBe(0);
  const gallery = page.locator("[data-tile-band]");
  const limit = await page
    .getByRole("navigation", { name: "On this page" })
    .locator("*")
    .count();
  const opening = await largestStyleRecalculation(page, async () => {
    await openContents(page);
  });
  const closing = await largestStyleRecalculation(page, async () => {
    await page.mouse.move(700, 500);
    await expect(gallery).toHaveCSS("mask-image", "none");
  });
  expect(opening).toBeLessThan(limit);
  expect(closing).toBeLessThan(limit);
});
