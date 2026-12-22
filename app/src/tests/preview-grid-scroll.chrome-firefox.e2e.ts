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

// An example gets its real height once it renders, which moves the sections
// below it.
async function expectOverviewInPlace(page: Page) {
  // The heights of the examples can add up to a fraction of a pixel more.
  await expect.poll(() => getOverviewOffset(page)).toBeLessThanOrEqual(1);
  await expect.poll(() => countLoadingNearViewport(page)).toBe(0);
  // The heading was in place above. A late height would move it in the layout
  // of the next frame.
  await flushFrames(page);
  expect(await getOverviewOffset(page)).toBeLessThanOrEqual(1);
}

function countSkippedExamples(page: Page) {
  return page.locator("[data-preview-inline]").evaluateAll((elements) => {
    const isSkipped = (element: Element) =>
      !element.checkVisibility({ contentVisibilityAuto: true });
    return elements.filter(isSkipped).length;
  });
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
