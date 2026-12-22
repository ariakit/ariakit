import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { countLoadingNearViewport } from "./preview-grid.e2e-helper.ts";

// The browser skips the examples away from the screen, which only have an
// estimated height until they render. Safari skips none. See gallery.css.

// Returns how far the first section below the gallery is from the place where a
// link to it scrolls, in pixels.
function getOverviewOffset(page: Page) {
  const heading = page.getByRole("heading", { name: "Overview", level: 2 });
  return heading.evaluate((element) => {
    const { scrollMarginTop } = getComputedStyle(element);
    const { top } = element.getBoundingClientRect();
    return Math.abs(Math.round(top - Number.parseFloat(scrollMarginTop)));
  });
}

async function expectSettled(page: Page) {
  await expect.poll(() => countLoadingNearViewport(page)).toBe(0);
  // A late height would move the page in the layout of the next frame.
  await flushFrames(page);
}

// An example gets its real height once it renders, which moves the sections
// below it.
async function expectOverviewInPlace(page: Page) {
  // The heights of the examples can add up to a fraction of a pixel more.
  await expect.poll(() => getOverviewOffset(page)).toBeLessThanOrEqual(1);
  await expectSettled(page);
  expect(await getOverviewOffset(page)).toBeLessThanOrEqual(1);
}

function countSkippedExamples(page: Page) {
  return page.locator("[data-preview-inline]").evaluateAll((elements) => {
    const isSkipped = (element: Element) =>
      !element.checkVisibility({ contentVisibilityAuto: true });
    return elements.filter(isSkipped).length;
  });
}

// Waits until the page skips no tiles. In Firefox, a retrying assertion on the
// root element slows down the page that it waits for.
async function expectTilesRendered(page: Page) {
  const rendersTiles = () =>
    page.evaluate(() =>
      document.documentElement.hasAttribute("data-renders-tiles"),
    );
  await expect.poll(rendersTiles).toBe(true);
}

function clickElement(element: Element) {
  if (!(element instanceof HTMLElement)) return;
  element.click();
}

// https://github.com/ariakit/ariakit/pull/8998#discussion_r5013148613
test("keeps skipping the examples when a section link opens in a new tab", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const skipped = await countSkippedExamples(page);
  expect(skipped).toBeGreaterThan(0);
  const toc = page.getByRole("navigation", { name: "On this page" });
  const newPage = context.waitForEvent("page");
  await toc
    .getByRole("link", { name: "Overview" })
    .click({ modifiers: ["ControlOrMeta"] });
  await newPage;
  expect(await countSkippedExamples(page)).toBe(skipped);
});

for (const width of [390, 1440]) {
  test(`opens the section below the gallery at its place at ${width}px`, async ({
    page,
  }) => {
    const path = "/react/recipes/navigation/";
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    // The table of contents hides on a narrow screen.
    const link = page.locator("a[href$='#overview']").first();
    await link.evaluate(clickElement);
    await expectOverviewInPlace(page);
    // Only the hash would change without a page between them.
    await page.goto("about:blank");
    await gotoAndSettle(page, `${path}#overview`);
    await expectOverviewInPlace(page);
  });

  // Such as with find in page, which passes the examples without a link. The
  // browser then keeps the place while they render.
  test(`holds the place below the gallery after a jump at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/radio/");
    expect(await countSkippedExamples(page)).toBeGreaterThan(0);
    const heading = page.getByRole("heading", { name: "Overview", level: 2 });
    await heading.evaluate((element) => element.scrollIntoView());
    await expect.poll(() => countSkippedExamples(page)).toBe(0);
    await expectOverviewInPlace(page);
  });

  test(`restores the place below the gallery after a reload and Back at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/navigation/");
    const heading = page.getByRole("heading", { name: "Overview", level: 2 });
    // A scroll without a link keeps the hash out of the URL. It passes the
    // examples, which then render and move the heading.
    await heading.evaluate((element) => element.scrollIntoView());
    await expect.poll(() => countSkippedExamples(page)).toBe(0);
    await heading.evaluate((element) => element.scrollIntoView());
    await expectOverviewInPlace(page);
    await page.reload();
    await expectOverviewInPlace(page);
    // The client router opens these pages.
    const home = page.getByRole("link", { name: "Ariakit" }).first();
    await home.evaluate(clickElement);
    await expect(heading).toHaveCount(0);
    await page.goBack();
    await expectOverviewInPlace(page);
  });
}

// Chrome saves the element that anchors the scroll position, and goes to it
// first on a reload. An element of the content moves while the page loads. The
// second page has no tiles.
// https://github.com/ariakit/ariakit/pull/8998#discussion_r5013270055
for (const { path, width, section } of [
  { path: "/react/recipes/navigation/", width: 390, section: "Overview" },
  { path: "/react/components/styling/", width: 1440, section: "CSS variables" },
]) {
  test(`goes to no other place on a slow reload of ${path}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const getPosition = () => page.evaluate(() => scrollY);
    const heading = page.getByRole("heading", { name: section, level: 2 });
    await heading.evaluate((element) => element.scrollIntoView());
    await expectTilesRendered(page);
    // The page has its final height now.
    await heading.evaluate((element) => element.scrollIntoView());
    await flushFrames(page);
    const position = await getPosition();
    // The content starts lower at first, as before late styles load, and the
    // page keeps the furthest place that it shows.
    const slowHead = `
      <style>main { padding-top: 300px !important; }</style>
      <script>
        let furthest = 0;
        const update = () => {
          furthest = Math.max(furthest, scrollY);
          document.documentElement.dataset.furthestScroll = furthest;
          requestAnimationFrame(update);
        };
        update();
      </script>
    `;
    await page.route(`**${path}`, async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      const body = html.replace("</head>", `${slowHead}</head>`);
      await route.fulfill({ response, body });
    });
    await page.reload();
    // A fraction of a pixel can round either way.
    await expect.poll(getPosition).toBeCloseTo(position, 0);
    const furthest = await page.evaluate(() =>
      Number(document.documentElement.dataset.furthestScroll),
    );
    expect(furthest).toBeCloseTo(position, 0);
  });
}

test("keeps the place of a jump before the scripts load", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\.js$/, async (route) => {
    await released;
    await route.continue();
  });
  await page.goto("/react/recipes/navigation/", { waitUntil: "commit" });
  const heading = page.getByRole("heading", { name: "Overview", level: 2 });
  await heading.evaluate((element) => element.scrollIntoView());
  await expectTilesRendered(page);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  release();
  await expect.poll(() => countSkippedExamples(page)).toBe(0);
  const getTop = () =>
    heading.evaluate((element) => element.getBoundingClientRect().top);
  await expectSettled(page);
  const top = await getTop();
  await page.reload();
  await expect.poll(getTop).toBeCloseTo(top, 0);
});

test("skips the examples of a page opened from a scrolled page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  await page.evaluate(() => scrollTo(0, 1500));
  await expectTilesRendered(page);
  // The client router opens this page and scrolls it to its top.
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: "Navigation", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Navigation", level: 1 }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expectSettled(page);
  expect(await countSkippedExamples(page)).toBeGreaterThan(0);
});
