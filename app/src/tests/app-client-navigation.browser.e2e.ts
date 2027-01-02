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
import { routePhotos } from "#app/test-utils/photos.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { getHeightToPageEnd, openContents } from "./contents.e2e-helper.ts";

// The client router moves the elements that stay with `moveBefore` where the
// browser has it, and Safari doesn't, so these tests run in every desktop
// browser. History and fragment navigation also differ between browsers.

const recipePath = "/react/recipes/avatar/";

test.beforeEach(({ page }) => routePhotos(page));

// A client navigation fetches the next page and swaps it in, which can take as
// long as a page load. Page loads have no time limit of their own in this
// config, so the heading of the next page gets the time of the test.
function expectNextPage(heading: Locator) {
  return expect(heading).toBeVisible({ timeout: 0 });
}

test("site navigation stays across pages and marks the next page", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const navigation = page.getByRole("navigation", { name: "Site" });
  const island = navigation.locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // A property on the elements stays only while the page doesn't load again and
  // the navigation keeps its elements. No visible state can show either. The
  // landmark around the island stays too, since a move of the island into a new
  // one makes the browser style and lay out every link again.
  await page.evaluate(() => {
    Object.assign(window, { appTestPage: true });
  });
  for (const element of [navigation, island]) {
    await element.evaluate((element) => {
      Object.assign(element, { appTestElement: true });
    });
  }
  await navigation.getByRole("link", { name: /^Breadcrumb/ }).click();
  await expectNextPage(
    page.getByRole("heading", { name: "Breadcrumb", level: 1 }),
  );
  await expect(
    navigation.getByRole("link", { name: /^Breadcrumb/ }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    navigation.getByRole("link", { name: /^Avatar/ }),
  ).not.toHaveAttribute("aria-current");
  expect(await page.evaluate(() => "appTestPage" in window)).toBe(true);
  for (const element of [navigation, island]) {
    expect(
      await element.evaluate((element) => "appTestElement" in element),
    ).toBe(true);
  }
});

test("the next page shows its top before the rest, and Back shows it whole", async ({
  page,
}) => {
  // One page load and two client navigations.
  test.setTimeout(test.info().timeout * 2);
  await gotoAndSettle(page, "/react/recipes/callout/");
  // Whether the browser has laid out the content of the last tile of the
  // gallery in the second frame of each page that the router shows. In the
  // first one, the browser only starts to tell which content is far from the
  // screen.
  await page.evaluate(() => {
    const shown: unknown[] = [];
    Object.assign(window, { appTestShown: shown });
    document.addEventListener("astro:after-swap", () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const title = document.querySelector(
            ".preview-grid > section:last-child h3",
          );
          shown.push(title?.checkVisibility({ contentVisibilityAuto: true }));
        });
      });
    });
  });
  const getShown = () =>
    page.evaluate(() => Reflect.get(window, "appTestShown"));
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ })
    .click();
  await expectNextPage(
    page.getByRole("heading", { name: "Copy Button", level: 1 }),
  );
  await expect.poll(getShown).toEqual([false]);
  // The rest follows without a scroll.
  const lastTile = page.locator(".preview-grid > section").last();
  await expect(lastTile).not.toBeInViewport();
  await expect
    .poll(() => {
      return lastTile
        .getByRole("heading", { level: 3 })
        .evaluate((title) =>
          title.checkVisibility({ contentVisibilityAuto: true }),
        );
    })
    .toBe(true);
  await page.goBack();
  await expectNextPage(
    page.getByRole("heading", { name: "Callout", level: 1 }),
  );
  await expect.poll(getShown).toEqual([false, true]);
});

test("a link to a section leads there right after a navigation", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  await openContents(page);
  const toc = page.getByRole("navigation", { name: "On this page" });
  // The click comes in the first frame of the next page, while most of the page
  // has yet to take its height.
  await page.evaluate(() => {
    document.addEventListener("astro:after-swap", () => {
      requestAnimationFrame(() => {
        const links = document.querySelectorAll<HTMLElement>(
          "#app-toc [data-app-toc-link]",
        );
        links[links.length - 1]?.click();
      });
    });
  });
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ })
    .click();
  await expectNextPage(
    page.getByRole("heading", { name: "Copy Button", level: 1 }),
  );
  await expect(page).toHaveURL(/\/copy-button\/#.+$/);
  const id = new URL(page.url()).hash.slice(1);
  await expect(page.locator(`[id="${id}"]`)).toBeInViewport();
  await expect(toc.getByRole("link").last()).toHaveAttribute(
    "aria-current",
    "location",
  );
});

test("the End key right after a navigation leads to the end of the page", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  // After a click in the site navigation, the key would scroll that navigation.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Recipes" })
    .click();
  // The key press comes while most of the page has yet to take its height. This
  // lasts only a few frames, and the function checks each one.
  await page.waitForFunction(() => document.querySelector("[data-app-later]"));
  await page.keyboard.press("End");
  // The parts above the end must not push it away as they take their heights.
  await expect(page.locator("[data-app-later]")).toHaveCount(0);
  await expect(page.getByRole("contentinfo")).toBeInViewport();
});

test("styles and scripts beside the shell of the next page work", async ({
  page,
}) => {
  // Astro puts the code of some components there. Today, other pages already
  // run the same code, so the test adds its own.
  await page.route("**/react/recipes/copy-button/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const code = `<style>h1 { color: rgb(1, 2, 3) }</style>
      <script>document.documentElement.lang = "pt"</script>`;
    await route.fulfill({
      response,
      body: html.replace(/<body[^>]*>/, (body) => body + code),
    });
  });
  await gotoAndSettle(page, "/react/recipes/callout/");
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ })
    .click();
  const heading = page.getByRole("heading", { name: "Copy Button", level: 1 });
  await expectNextPage(heading);
  await expect(heading).toHaveCSS("color", "rgb(1, 2, 3)");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");
});

test("a link that works before the navigations hydrate marks the next page", async ({
  page,
}) => {
  // The navigations hydrate only once this script arrives.
  const script = Promise.withResolvers<void>();
  await page.route(/\/app-navigation\.react\b/, async (route) => {
    await script.promise;
    await route.fallback();
  });
  // The load event would wait for the script.
  await page.goto(recipePath, { waitUntil: "domcontentloaded" });
  // The client router takes the link only after its own script runs, which adds
  // a state to the history entry.
  await page.waitForFunction(() => window.history.state != null);
  // The property stays only while the page doesn't load again.
  await page.evaluate(() => {
    Object.assign(window, { appTestPage: true });
  });
  const main = page.getByRole("navigation", { name: "Main" });
  const site = page.getByRole("navigation", { name: "Site" });
  const mainIsland = page.locator("astro-island", { has: main });
  const siteIsland = site.locator("astro-island");
  await expect(mainIsland).toHaveAttribute("ssr");
  await expect(siteIsland).toHaveAttribute("ssr");
  await main.getByRole("link", { name: "Components" }).click();
  await expectNextPage(page.getByRole("heading", { name: "Button", level: 1 }));
  expect(await page.evaluate(() => "appTestPage" in window)).toBe(true);
  script.resolve();
  // Like the next page, the script gets the time of the test.
  await expect(mainIsland).not.toHaveAttribute("ssr", { timeout: 0 });
  await expect(siteIsland).not.toHaveAttribute("ssr", { timeout: 0 });
  await expect(main.locator("[aria-current]")).toHaveText("Components");
  await expect(site.locator("a[aria-current]")).toHaveText(/^Button/);
});

test("site navigation shows the link of the next page", async ({ page }) => {
  // One page load and two client navigations, as in the test below.
  test.setTimeout(test.info().timeout * 2);
  await gotoAndSettle(page, "/react/recipes/truncated-text/");
  const navigation = page.getByRole("navigation", { name: "Site" });
  const first = navigation.getByRole("link", { name: "App Shell" });
  const last = navigation.getByRole("link", { name: "Truncated Text" });
  await expect(last).toBeInViewport();
  await expect(first).not.toBeInViewport();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Recipes" })
    .click();
  await expectNextPage(
    page.getByRole("heading", { name: "App Shell", level: 1 }),
  );
  await expect(first).toBeInViewport();
  await expect(last).not.toBeInViewport();
  await page.goBack();
  await expectNextPage(
    page.getByRole("heading", { name: "Truncated Text", level: 1 }),
  );
  await expect(last).toBeInViewport();
});

test("Back after a link to a place on the page shows that page", async ({
  page,
}) => {
  // The test loads a page and makes two client navigations that fetch a page,
  // which can take the whole default budget on a slow runner, so it gets twice
  // the budget.
  test.setTimeout(test.info().timeout * 2);
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(toc.locator("astro-island")).not.toHaveAttribute("ssr");
  await openContents(page);
  await toc.getByRole("link", { name: "Photo with Initials Fallback" }).click();
  await expect(page).toHaveURL(/\/react\/recipes\/avatar\/#.+$/);
  const hashURL = page.url();
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Breadcrumb/ })
    .click();
  await expectNextPage(
    page.getByRole("heading", { name: "Breadcrumb", level: 1 }),
  );
  await page.goBack();
  await expect(page).toHaveURL(hashURL);
  await expectNextPage(page.getByRole("heading", { name: "Avatar", level: 1 }));
  await page.goBack();
  await expect(page).toHaveURL(/\/react\/recipes\/avatar\/$/);
  await expect(
    page.getByRole("heading", { name: "Avatar", level: 1 }),
  ).toBeVisible();
});

test("Back to a page marks the section of its hash", async ({ page }) => {
  // One page load and two client navigations, as in the test above.
  test.setTimeout(test.info().timeout * 2);
  await gotoAndSettle(page, "/react/recipes/carousel/");
  // In a window this tall, this section is at the top close to the end of the
  // page, where only the hash marks it instead of the last one. In a taller
  // window, the section would need the very end of the page, which Firefox
  // misses on Back while the examples still load.
  const height = await getHeightToPageEnd(
    page.getByRole("heading", { name: "Text on a photo" }),
  );
  await page.setViewportSize({ width: 1280, height: height - 150 });
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(toc.locator("astro-island")).not.toHaveAttribute("ssr");
  const section = toc.getByRole("link", { name: "Text on a photo" });
  await openContents(page);
  await section.click();
  await expect(section).toHaveAttribute("aria-current", "location");
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Breadcrumb/ })
    .click();
  await expectNextPage(
    page.getByRole("heading", { name: "Breadcrumb", level: 1 }),
  );
  // The URL changes at once, but the page can take longer to load than a link
  // has to bring its heading into place, which is two seconds.
  await page.route("**/react/recipes/carousel/", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  await page.goBack();
  await expectNextPage(
    page.getByRole("heading", { name: "Carousel", level: 1 }),
  );
  await expect(section).toHaveAttribute("aria-current", "location");
  await expect(
    toc.getByRole("link", { name: "Accessibility" }),
  ).not.toHaveAttribute("aria-current");
});
