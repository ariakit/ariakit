import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { PREVIEW_FRAME_MARGIN } from "#app/lib/preview-frames.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { largestStyleRecalculation } from "#app/test-utils/style.ts";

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
  // The bar of the card has a status of its own.
  const status = article.locator("[data-preview-stage]").getByRole("status");
  await expect(status).toHaveText("Article loaded");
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

// The gallery counts its columns from the width of the shell and its open
// sidebars, less the side rulers. The table of contents shows from 1152px. With
// the navigation open, the narrowest window with 2 columns is 1410px wide.
for (const { width, navigation, columns } of [
  { width: 390, navigation: false, columns: 1 },
  { width: 1000, navigation: false, columns: 2 },
  { width: 1000, navigation: true, columns: 1 },
  { width: 1400, navigation: true, columns: 1 },
  { width: 1440, navigation: true, columns: 2 },
  { width: 1600, navigation: false, columns: 3 },
  { width: 1900, navigation: true, columns: 3 },
  { width: 2400, navigation: true, columns: 4 },
]) {
  test(`gallery tiles take ${columns} columns at ${width}px with the navigation ${navigation ? "open" : "closed"}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await gotoAndSettle(page, "/react/recipes/navigation/");
    const sidebar = page.getByRole("navigation", { name: "Site" });
    if (!navigation && width >= 768) {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    }
    await expect(sidebar).toBeVisible({ visible: navigation });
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
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  const sidebar = page.getByRole("navigation", { name: "Site" });
  const limit = await page
    .getByRole("navigation", { name: "On this page" })
    .locator("*")
    .count();
  // The panel hides when its fold ends, so the action waits for it, and the
  // trace has every frame of the fold.
  const closing = await largestStyleRecalculation(page, async () => {
    await toggle.click();
    await expect(sidebar).toBeHidden();
  });
  const opening = await largestStyleRecalculation(page, () => toggle.click());
  await expect(sidebar).toBeVisible();
  expect(closing).toBeLessThan(limit);
  expect(opening).toBeLessThan(limit);
});

// The first example of each gallery row at 1600px, and then the first section
// after the gallery.
const tocSteps = [
  { id: "select-all", link: "Select All" },
  { id: "floating-check", link: "Floating Check" },
  { id: "card-badges", link: "Card Badges" },
  { id: "selection-limit", link: "Selection Limit" },
  { id: "error-message", link: "Error Message" },
  { id: "switch", link: "12 Switch" },
  { id: "overview", link: "Overview" },
];

function scrollToSection(page: Page, id: string) {
  return page.evaluate((id) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, id);
}

// Counts the islands and preview frames near the viewport that still load.
// Preview cards hydrate and load their frames within PREVIEW_FRAME_MARGIN of
// the viewport, which restyles the page.
function countLoadingNearViewport(page: Page) {
  return page.evaluate((margin) => {
    const islands = document.querySelectorAll("astro-island[ssr]");
    const frames = document.querySelectorAll(
      '[data-preview-card] [aria-busy="true"]',
    );
    const elements = [
      // React puts a link that preloads each photo before the content.
      ...Array.from(
        islands,
        (island) => island.querySelector(":scope > :not(link)") ?? island,
      ),
      ...Array.from(frames),
    ];
    return elements.filter((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.bottom < -margin) return false;
      return rect.top < window.innerHeight + margin;
    }).length;
  }, Number.parseFloat(PREVIEW_FRAME_MARGIN));
}

// When aria-current moves, Chrome restyles each item around the link that
// anchors a :has() before the last compound of a selector, with the rows inside
// it. So the styles of the rows read classes and attributes there. The active
// part of the end ruler reads them too.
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
