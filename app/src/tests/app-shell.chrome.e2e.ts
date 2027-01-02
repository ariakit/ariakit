/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { FrameLocator, Locator, Page } from "@playwright/test";
import { expect as baseExpect } from "@playwright/test";
import { PREVIEW_FRAME_MARGIN } from "#app/lib/preview-frames.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { routePhotos } from "#app/test-utils/photos.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import {
  flushFrames,
  gotoAndSettle,
  waitForIslands,
} from "#app/test-utils/preview.ts";
import {
  getHeightToPageEnd,
  isUncovered,
  openContents,
} from "./contents.e2e-helper.ts";

const recipePath = "/react/recipes/app-shell/";

// These pages load several other pages in frames. On a slow runner, a page can
// need more than the default 5 seconds until it is ready, or until the next one
// takes its place, and a test can take the whole default 30 seconds.
// https://github.com/ariakit/ariakit/issues/8009
const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 60_000 });

/**
 * Adds an output to the preview page in the frame that counts how often its
 * viewport resizes. The preview page reports no layout of its own, so this
 * shows how often it lays out at a new width.
 */
async function countFrameResizes(frame: FrameLocator) {
  await frame.locator("html").evaluate(() => {
    const counter = document.createElement("output");
    counter.id = "resize-count";
    counter.value = "0";
    document.body.append(counter);
    window.addEventListener("resize", () => {
      counter.value = String(Number(counter.value) + 1);
    });
  });
  return frame.locator("#resize-count");
}

/**
 * Returns how much narrower the preview page is than the card viewport around
 * the frame, which is 0 once the frame fills the card.
 */
async function getUnfilledFrameWidth(iframe: Locator) {
  const frameWidth = await iframe
    .contentFrame()
    .locator("html")
    .evaluate(() => window.innerWidth);
  const cardWidth = await iframe.evaluate(
    (element) => element.parentElement?.clientWidth,
  );
  if (cardWidth == null) return null;
  return cardWidth - frameWidth;
}

/**
 * Lists the widths of an element of the preview page in the frame, once for
 * each new width that a frame renders, in an attribute of the root element. An
 * element with the list would take room from the example and change its layout.
 */
async function recordFrameWidths(frame: FrameLocator, element: Locator) {
  await element.evaluate((element) => {
    const widths: number[] = [];
    const record = () => {
      const width = Math.round(element.getBoundingClientRect().width);
      if (widths.at(-1) !== width) {
        widths.push(width);
        document.documentElement.dataset.recordedWidths = widths.join(" ");
      }
      requestAnimationFrame(record);
    };
    record();
  });
  const root = frame.locator("html");
  return (expected: string) =>
    expect(root).toHaveAttribute("data-recorded-widths", expected);
}

test("site navigation marks the page without a trailing slash", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath.replace(/\/$/, ""));
  await expect(
    page
      .getByRole("navigation", { name: "Site" })
      .getByRole("link", { name: "App Shell" }),
  ).toHaveAttribute("aria-current", "page");
});

test("site navigation marks the component on its API reference pages", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/separator/separator/");
  await expect(
    page
      .getByRole("navigation", { name: "Site" })
      .getByRole("link", { name: "Separator" }),
  ).toHaveAttribute("aria-current", "page");
});

test("site navigation describes each page with its example count", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const navigation = page.getByRole("navigation", { name: "Site" });
  await expect(
    navigation.getByRole("link", { name: "App Shell" }),
  ).toHaveAccessibleDescription(/^\d+ examples$/);
  await expect(
    navigation.getByRole("link", { name: "Combobox" }),
  ).toHaveAccessibleDescription(/^\d+ examples?$/);
});

test("site navigation describes a page with Ariakit Plus and its example count", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, recipePath);
  const navigation = page.getByRole("navigation", { name: "Site" });
  // The exact name shows that the badge stays out of it.
  await expect(
    navigation.getByRole("link", { name: "Code Block", exact: true }),
  ).toHaveAccessibleDescription(/^Plus \d+ examples$/);
});

test("site navigation groups the recipes by category", async ({ page }) => {
  await gotoAndSettle(page, recipePath);
  const navigation = page.getByRole("navigation", { name: "Site" });
  const forms = navigation.getByRole("group", { name: "Forms" });
  await expect(forms.getByRole("link", { name: "Checkbox" })).toBeVisible();
  await expect(forms.getByRole("link", { name: "Text Field" })).toBeVisible();
  await expect(forms.getByRole("link", { name: "App Shell" })).toHaveCount(0);
  await expect(
    navigation
      .getByRole("group", { name: "Layout" })
      .getByRole("link", { name: "App Shell" }),
  ).toBeVisible();
});

test("site navigation shows an icon before each label", async ({ page }) => {
  await gotoAndSettle(page, recipePath);
  const navigation = page.getByRole("navigation", { name: "Site" });
  // The links of the other sections are there too, but hidden. The first link
  // is the logo.
  const [, ...links] = await navigation
    .getByRole("link", { includeHidden: true })
    .all();
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    await expect(link.locator("svg")).toHaveCount(1);
  }
  // The exact name shows that the icon stays out of the link name, which is the
  // page title, and the icon comes before the label.
  const checkbox = navigation.getByRole("link", {
    name: "Checkbox",
    exact: true,
  });
  const [icon, label] = await Promise.all([
    checkbox.locator("svg").boundingBox(),
    checkbox.getByText("Checkbox").boundingBox(),
  ]);
  expect(icon?.x).toBeLessThan(label?.x ?? Number.NaN);
});

test("site navigation shows the link of the page when the page loads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  for (const path of [
    "/react/recipes/truncated-text/",
    "/tailwind/styles/variants/",
  ]) {
    await page.goto(path);
    const navigation = page.getByRole("navigation", { name: "Site" });
    await expect(navigation.locator("[aria-current='page']")).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test("site navigation shows the link of the page before it hydrates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  // Without module scripts, no island hydrates.
  await page.route("**/*", (route) => {
    if (route.request().resourceType() === "script") return route.abort();
    return route.fallback();
  });
  for (const path of [
    "/react/recipes/truncated-text/",
    "/tailwind/styles/variants/",
  ]) {
    await page.goto(path);
    const sidebar = page.locator("#app-navigation");
    await expect(sidebar.locator("astro-island[ssr]")).toBeAttached();
    await expect(sidebar.locator("[aria-current='page']")).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

// The sections have no pages, so the top bar links each one to its first entry
// in the site navigation.
for (const { name, from, entry } of [
  {
    name: "Recipes",
    from: "/react/components/separator/",
    entry: "App Shell",
  },
  { name: "Components", from: recipePath, entry: "Button" },
]) {
  test(`top bar links ${name} to its first entry`, async ({ page }) => {
    await routePhotos(page);
    await gotoAndSettle(page, from);
    const main = page.getByRole("navigation", { name: "Main" });
    await expect(main.getByRole("link", { name })).not.toHaveAttribute(
      "aria-current",
    );
    await main.getByRole("link", { name }).click();
    await expect(main.getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Sections can have pages with the same name, so find the entry by its
    // state.
    const site = page.getByRole("navigation", { name: "Site" });
    await expect(site.locator("[aria-current='page']")).toHaveAccessibleName(
      entry,
    );
  });
}

// Astro renders the main and footer navigations without script, so they leave
// out the scroll buttons, which would do nothing there.
test("site navigations without script render no scroll buttons", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const options = { includeHidden: true };
  for (const name of ["Main", "Footer"]) {
    const root = page
      .getByRole("navigation", { name, ...options })
      .locator("..");
    await expect(
      page.getByRole("navigation", { name, ...options }),
    ).toHaveCount(1);
    await expect(
      root.getByRole("button", { name: "Scroll backward", ...options }),
    ).toHaveCount(0);
    await expect(
      root.getByRole("button", { name: "Scroll forward", ...options }),
    ).toHaveCount(0);
  }
});

test("site sidebars hold one navigation landmark each", async ({ page }) => {
  await gotoAndSettle(page, recipePath);
  // Astro renders the sidebars, and their rows hydrate as separate islands, so
  // the Nav and the Toc in them opt out of their own landmarks.
  const site = page.getByRole("navigation", { name: "Site" });
  await expect(site.getByRole("link", { name: "App Shell" })).toBeVisible();
  await expect(site.getByRole("navigation")).toHaveCount(0);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(
    toc.getByRole("link", { name: "Centered on the window" }),
  ).toBeVisible();
  await expect(toc.getByRole("navigation")).toHaveCount(0);
});

test("table of contents marks the section in view", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/carousel/");
  // In a window this tall, the last two sections of this page are too short to
  // reach the top, also with the space that a link leaves above a heading.
  const height = await getHeightToPageEnd(
    page.getByRole("heading", { name: "Text on a photo" }),
  );
  await page.setViewportSize({ width: 1280, height: height + 200 });
  const toc = page.getByRole("navigation", { name: "On this page" });
  // The table of contents marks the current section after its island hydrates.
  const island = page
    .getByRole("navigation", { name: "On this page" })
    .locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // The page title is current before the examples heading reaches the top.
  const title = page
    .getByRole("navigation", { name: "On this page" })
    .locator('a[href="#top"]');
  await expect(title).toHaveText("Carousel");
  await expect(title).toHaveAttribute("aria-current", "location");
  await expect(
    toc.getByRole("link", { name: "Text on a photo" }),
  ).not.toHaveAttribute("aria-current");
  // The last sections are too short to reach the top. At the end of the page,
  // the activation line has slid down past the last heading.
  await openContents(page);
  await toc.getByRole("link", { name: "Accessibility" }).click();
  await expect(
    toc.getByRole("link", { name: "Accessibility" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    toc.getByRole("link", { name: "Text on a photo" }),
  ).not.toHaveAttribute("aria-current");
  // A click on the earlier section also scrolls to the end, where both headings
  // are above the line, and marks the clicked section.
  await openContents(page);
  await toc.getByRole("link", { name: "Text on a photo" }).click();
  await expect(
    toc.getByRole("link", { name: "Text on a photo" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    toc.getByRole("link", { name: "Accessibility" }),
  ).not.toHaveAttribute("aria-current");
  // Scrolling by hand follows the line again, which is still past the last
  // heading near the end.
  await expect
    .poll(
      async () => {
        await page.mouse.wheel(0, -4);
        return toc
          .getByRole("link", { name: "Accessibility" })
          .getAttribute("aria-current");
      },
      { intervals: [50] },
    )
    .toBe("location");
  // Scrolling up from the end slides the line back up, past the earlier
  // heading.
  await expect
    .poll(
      async () => {
        await page.mouse.wheel(0, -40);
        return toc
          .getByRole("link", { name: "Text on a photo" })
          .getAttribute("aria-current");
      },
      { intervals: [50] },
    )
    .toBe("location");
  await expect(
    toc.getByRole("link", { name: "Accessibility" }),
  ).not.toHaveAttribute("aria-current");
});

test("table of contents keeps the page content in place while the page loads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // Without motion, the shell changes the layout at once, so the counts below
  // show only where the content lands. A parse that pauses inside a sidebar can
  // also start its open transition, which this test doesn't cover.
  await page.emulateMedia({ reducedMotion: "reduce" });
  // A slow download lets the browser paint the page before it parses the end of
  // the document, as on a real network.
  const session = await page.context().newCDPSession(page);
  await session.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 50,
    downloadThroughput: 1_000_000,
    uploadThroughput: 1_000_000,
  });
  // Counts the distinct title positions, first preview card widths, and
  // positions of the visible table of contents on the frames from the first
  // paint.
  await page.addInitScript(() => {
    const titleXs = new Set<number>();
    const cardWidths = new Set<number>();
    const tocYs = new Set<number>();
    const counter = document.createElement("output");
    counter.id = "layout-count";
    counter.hidden = true;
    const record = () => {
      const title = document.querySelector("main h1");
      const card = document.querySelector("[data-preview-card]");
      const toc = document.querySelector('[aria-label="On this page"]');
      if (title) {
        titleXs.add(title.getBoundingClientRect().x);
      }
      if (card) {
        cardWidths.add(card.getBoundingClientRect().width);
      }
      if (toc?.checkVisibility({ visibilityProperty: true })) {
        tocYs.add(toc.getBoundingClientRect().y + window.scrollY);
      }
      counter.value = `${titleXs.size} ${cardWidths.size} ${tocYs.size}`;
      if (document.body && !counter.isConnected) {
        document.body.append(counter);
      }
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
  // The page content shifts during the download, so the test needs no more.
  await page.goto("/react/recipes/text-field/", { waitUntil: "commit" });
  await expect(
    page.getByRole("navigation", { name: "On this page" }),
  ).toBeVisible();
  // A table of contents that arrives after the content narrows it in the frame
  // that renders the table, which the counter records on the next frame.
  await flushFrames(page);
  await expect(page.locator("#layout-count")).toHaveText("1 1 1");
});

test("table of contents lists the gallery examples", async ({ page }) => {
  test.skip(...withoutPlus);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  const island = page
    .getByRole("navigation", { name: "On this page" })
    .locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // The examples heading is hidden in the page, and the card titles are
  // headings under it, with the same links as the other headings.
  await expect(
    page.getByRole("heading", { name: "Examples", level: 2 }),
  ).toHaveClass(/sr-only/);
  const cardTitle = page
    .getByRole("region", { name: "Keyboard Shortcuts" })
    .getByRole("heading", { name: "Keyboard Shortcuts", level: 3 });
  await expect(
    cardTitle.getByRole("link", { name: "Keyboard Shortcuts" }),
  ).toHaveAttribute("href", "#shortcuts");
  // The card titles nest under the examples link, and the other headings follow
  // it. Each list item starts with its own link.
  const getItem = (name: string) =>
    toc.getByRole("listitem").filter({
      has: page.locator(":scope > a").filter({ hasText: name }),
    });
  const examples = getItem("Examples");
  await expect(
    examples.getByRole("link", { name: "Keyboard Shortcuts" }),
  ).toBeVisible();
  await expect(examples.getByRole("link", { name: "Overview" })).toHaveCount(0);
  // The list of the examples is ordered. The name of a row starts with the
  // number of its tile, so an example named after its page has a name of its
  // own.
  await expect(examples.getByRole("list")).toHaveJSProperty("tagName", "OL");
  await expect(
    toc.getByRole("link", { name: "01 Tooltip", exact: true }),
  ).toHaveAttribute("href", "#tooltip");
  await expect(
    toc.getByRole("link", { name: "Tooltip", exact: true }),
  ).toHaveAttribute("href", "#top");
  const shortcuts = toc.getByRole("link", {
    name: "02 Keyboard Shortcuts",
    exact: true,
  });

  await cardTitle.getByRole("link", { name: "Keyboard Shortcuts" }).click();
  await expect(page).toHaveURL(/#shortcuts$/);
  await expect(shortcuts).toHaveAttribute("aria-current", "location");
  // Cards side by side share a row, so their titles reach the top together. The
  // one that a link scrolled to is current.
  await openContents(page);
  await toc.getByRole("link", { name: "Truncated Text" }).click();
  await expect(
    toc.getByRole("link", { name: "Truncated Text" }),
  ).toHaveAttribute("aria-current", "location");
  // The link moves focus to the card, as a click on it does, so its preview
  // scrolls.
  const getCard = (title: string) =>
    page.getByRole("region", { name: title }).locator("[data-preview-card]");
  await expect(getCard("Truncated Text")).toBeFocused();
  // Scrolling on starts from the clicked card, without going back to the first
  // card of its row. The pointer stays over the header, since the focused card
  // would take the wheel.
  const current = page
    .getByRole("navigation", { name: "On this page" })
    .locator("[aria-current]");
  // The text of a row starts with the number of its tile, and ends with the
  // badge of an example with Ariakit Plus.
  const getCurrentTitle = async () =>
    (await current.textContent())?.replace(/^\d+ |Plus$/g, "");
  const visited = new Set<string | undefined>();
  await page.mouse.move(1100, 24);
  await expect
    .poll(
      async () => {
        await page.mouse.wheel(0, 20);
        const text = await getCurrentTitle();
        visited.add(text);
        return text;
      },
      { intervals: [50] },
    )
    .toBe("Collapsed Sidebar");
  expect([...visited]).toEqual(["Truncated Text", "Collapsed Sidebar"]);
  await openContents(page);
  await toc.getByRole("link", { name: "Disabled Action" }).click();
  await expect(
    toc.getByRole("link", { name: "Disabled Action" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    toc.getByRole("link", { name: "Truncated Text" }),
  ).not.toHaveAttribute("aria-current");
  // A preview frame becomes active too, and a card far below takes focus before
  // it hydrates, and then becomes active.
  await page
    .getByRole("navigation", { name: "On this page" })
    .locator('a[href="#tooltip"]')
    .click();
  await expect(getCard("Tooltip")).toBeFocused();
  await expect(
    page.locator('iframe[title="Tooltip"]').contentFrame().locator("html"),
  ).toHaveAttribute("data-preview-active", "");
  await toc.getByRole("link", { name: "Placements" }).click();
  await expect(getCard("Placements")).toBeFocused();
  await expect(
    page
      .getByRole("region", { name: "Placements" })
      .locator("astro-island")
      .first(),
  ).not.toHaveAttribute("ssr");

  // The examples link scrolls to the top of the gallery.
  await toc.getByRole("link", { name: "Examples" }).click();
  await expect(toc.getByRole("link", { name: "Examples" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(page.getByRole("region", { name: "Tooltip" })).toBeInViewport();
  await expect(
    page.getByRole("heading", { name: "Tooltip", level: 1 }),
  ).not.toBeInViewport();

  // The page title links to the top of the page.
  const title = page
    .getByRole("navigation", { name: "On this page" })
    .locator('a[href="#top"]');
  await title.click();
  await expect(title).toHaveAttribute("aria-current", "location");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("table of contents says once that all examples need Ariakit Plus", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const toc = page.getByRole("navigation", { name: "On this page" });
  const heading = toc.getByRole("link", { name: "Examples" });
  const examples = toc
    .getByRole("listitem")
    .filter({ has: page.locator(":scope > a").filter({ hasText: "Examples" }) })
    .last()
    .getByRole("list")
    .getByRole("link");

  await gotoAndSettle(page, "/react/recipes/pattern/");
  await expect(heading).toHaveText("Examples Plus", {
    useInnerText: true,
  });
  await expect(heading).toHaveAccessibleDescription("Plus");
  await expect(examples).not.toHaveCount(0);
  await expect(examples.filter({ hasText: /Plus$/ })).toHaveCount(0);

  // Only some examples of this page need it.
  await gotoAndSettle(page, "/react/recipes/tabs/");
  await expect(heading).toHaveText("Examples");
  await expect(heading).toHaveAccessibleDescription("");
  const sticky = examples.filter({ hasText: "Sticky Tab Row" });
  await expect(sticky).toHaveAccessibleDescription("Plus");
  await expect(examples.filter({ hasText: /Plus$/ })).toHaveCount(1);
});

test("table of contents marks the second tile of a gallery row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  const island = page
    .getByRole("navigation", { name: "On this page" })
    .locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // At this width, the Password Visibility Toggle tile is the second tile of
  // its row, so its section starts at the same top as the tile before it. The
  // link marks the tile that it goes to, not the first tile of the row.
  await openContents(page);
  await toc.getByRole("link", { name: "Password Visibility Toggle" }).click();
  await expect(
    toc.getByRole("link", { name: "Password Visibility Toggle" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("region", { name: "Password Visibility Toggle" }),
  ).toBeInViewport();
});

test("table of contents marks a gallery tile again on a second click", async ({
  page,
}) => {
  // In a tall window, this tile is near the end of the page, where a later
  // section is current while the page scrolls by hand.
  await page.setViewportSize({ width: 1280, height: 1300 });
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(toc.locator("astro-island")).not.toHaveAttribute("ssr");
  const link = toc.getByRole("link", { name: "Narrow Reading Column" });
  await openContents(page);
  await link.click();
  await expect(link).toHaveAttribute("aria-current", "location");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(link).not.toHaveAttribute("aria-current");
  // The hash stays the same, and the page scrolls to the tile by itself.
  await link.click();
  await expect(link).toHaveAttribute("aria-current", "location");
});

const phone = { width: 390, height: 844 };

function getSiteNavigation(page: Page) {
  return page.getByRole("navigation", { name: "Site" });
}

test("site navigation lists every section, with the one of the page open", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const navigation = getSiteNavigation(page);
  const topBar = page.getByRole("navigation", { name: "Main" });
  await waitForIslands(navigation);
  await expect(topBar).toBeInViewport();
  const recipes = navigation.getByRole("button", { name: "Recipes" });
  const styles = navigation.getByRole("button", { name: "Styles" });
  const components = navigation.getByRole("button", { name: "Components" });
  await expect(recipes).toHaveAttribute("aria-expanded", "true");
  await expect(styles).toHaveAttribute("aria-expanded", "false");
  await expect(components).toHaveAttribute("aria-expanded", "false");
  await expect(
    navigation.getByRole("link", { name: "App Shell" }),
  ).toBeInViewport();
  const rows = [
    components,
    styles,
    recipes,
    navigation.getByRole("link", { name: "Pricing" }),
  ];
  const getTops = () =>
    Promise.all(rows.map(async (row) => (await row.boundingBox())?.y));
  // Nothing moves as the top bar scrolls away.
  const tops = await getTops();
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect(topBar).not.toBeInViewport();
  await flushFrames(page);
  expect(await getTops()).toEqual(tops);
  // More than one section can be open.
  await styles.click();
  await expect(styles).toHaveAttribute("aria-expanded", "true");
  await expect(recipes).toHaveAttribute("aria-expanded", "true");
  await expect(
    navigation.getByRole("link", { name: "ak-layer" }),
  ).toBeVisible();
});

/** Returns where the text of each element starts, without repeating a place. */
async function getTextEdges(elements: Locator) {
  const edges = await elements.evaluateAll((elements) =>
    elements.map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return Math.round(range.getBoundingClientRect().left);
    }),
  );
  return [...new Set(edges)];
}

test("site navigation lines up all its rows with the logo", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const navigation = getSiteNavigation(page);
  await waitForIslands(navigation);
  // The section that opens isn't the one of the page.
  await navigation.getByRole("button", { name: "Styles" }).click();
  await expect(
    navigation.getByRole("link", { name: "ak-layer" }),
  ).toBeVisible();
  const labels = navigation
    .locator(".ui-nav-link-label, .ui-nav-button-content")
    .filter({ visible: true });
  const edges = await getTextEdges(labels);
  expect(edges).toHaveLength(1);
  // The logo has the mark over the icons, and the name over the labels.
  const logo = navigation.getByRole("link", { name: "Ariakit Beta" });
  const icon = navigation
    .getByRole("link", { name: "ak-layer" })
    .locator("svg");
  const [markBox, nameBox, iconBox] = await Promise.all([
    logo.locator("svg").first().boundingBox(),
    logo.locator("svg").last().boundingBox(),
    icon.boundingBox(),
  ]);
  if (!markBox || !nameBox || !iconBox) throw new Error("A box is missing");
  expect(Math.abs(markBox.x - iconBox.x)).toBeLessThan(1);
  expect(Math.abs(nameBox.x - (edges[0] ?? Number.NaN))).toBeLessThan(1);
});

test("site navigation ends the open section with a line", async ({ page }) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const navigation = getSiteNavigation(page);
  await waitForIslands(navigation);
  const lines = navigation
    .getByRole("separator", { includeHidden: true })
    .filter({ visible: true });
  await expect(lines).toHaveCount(1);
  const styles = navigation.getByRole("button", { name: "Styles" });
  const lineBox = await lines.boundingBox();
  const stylesBox = await styles.boundingBox();
  if (!lineBox || !stylesBox) throw new Error("A box is missing");
  expect(stylesBox.y - lineBox.y).toBeGreaterThan(20);
  // Two groups of the section are closer to each other than the line is to what
  // is around it.
  const label = navigation.getByText("Abstract components");
  const labelBox = await label.boundingBox();
  const lastPage = navigation
    .getByRole("list")
    .filter({ has: page.getByRole("link", { name: "Separator" }) })
    .last()
    .getByRole("link")
    .last();
  const linkBox = await lastPage.boundingBox();
  if (!labelBox || !linkBox) throw new Error("A box is missing");
  const groupSpace = labelBox.y - (linkBox.y + linkBox.height);
  expect(groupSpace).toBeLessThan(20);
  // No section is open, so nothing needs an end.
  await navigation.getByRole("button", { name: "Components" }).click();
  await expect(lines).toHaveCount(0);
});

test("site navigation shows the abstract components above the guides", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const navigation = getSiteNavigation(page);
  const groups = navigation.getByRole("group");
  await expect(groups).toHaveCount(2);
  const abstract = groups.first();
  await expect(abstract).toHaveAccessibleName("Abstract components");
  await expect(groups.last()).toHaveAccessibleName("Guides");
  const role = navigation.getByRole("link", { name: "Role" });
  // The link isn't in the first list too.
  await expect(role).toHaveCount(1);
  await expect(abstract.getByRole("link", { name: "Role" })).toBeVisible();
  await expect(abstract.getByRole("link", { name: "Separator" })).toBeHidden();
});

test("the pages of the open section stay in place on the next page", async ({
  page,
}) => {
  await routePhotos(page);
  await gotoAndSettle(page, "/react/recipes/truncated-text/");
  const navigation = getSiteNavigation(page);
  await waitForIslands(navigation);
  // Records the smallest height of the list, on each frame.
  await page.evaluate(() => {
    const output = document.createElement("output");
    output.id = "smallest-height";
    output.hidden = true;
    // The client router replaces the body, not the root.
    document.documentElement.append(output);
    let smallest = Number.POSITIVE_INFINITY;
    const record = () => {
      const list = document.querySelector("#app-navigation .ui-nav");
      smallest = Math.min(smallest, list?.scrollHeight ?? 0);
      output.value = String(smallest);
      requestAnimationFrame(record);
    };
    record();
  });
  const height = await page.locator("#smallest-height").textContent();
  await navigation.getByRole("link", { name: "Tooltip" }).click();
  await expect(
    page.getByRole("heading", { name: "Tooltip", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  await flushFrames(page);
  // The section would open again from nothing.
  await expect(page.locator("#smallest-height")).toHaveText(`${height}`);
});

test("site navigation shows the current link with only its surface", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const getSurface = (link: Locator) =>
    link.evaluate((element) => getComputedStyle(element).backgroundColor);
  const navigation = getSiteNavigation(page);
  const current = navigation.getByRole("link", { name: "App Shell" });
  const other = navigation.getByRole("link", { name: "Breadcrumb" });
  const idle = await getSurface(other);
  await other.hover();
  await expect.poll(() => getSurface(other)).not.toBe(idle);
  // The surface of the current link is two steps from the page, so it differs
  // from the one of the link under the pointer.
  const hovered = await getSurface(other);
  expect(await getSurface(current)).not.toBe(hovered);
  await expect(current.locator(".ui-bar")).toHaveCount(0);
});

for (const path of ["/", recipePath]) {
  test(`top bar has its links on the middle of the page on ${path}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await routePhotos(page);
    await gotoAndSettle(page, path);
    const links = page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link");
    const getCenterOffset = async () => {
      const [firstBox, lastBox] = await Promise.all([
        links.first().boundingBox(),
        links.last().boundingBox(),
      ]);
      if (!firstBox || !lastBox) return Number.POSITIVE_INFINITY;
      return Math.abs((firstBox.x + lastBox.x + lastBox.width) / 2 - 720);
    };
    await expect.poll(getCenterOffset).toBeLessThan(1);
  });
}

test("the header sticks only on a page without the site navigation", async ({
  page,
}) => {
  await gotoAndSettle(page, "/pricing/");
  const topBar = page.getByRole("navigation", { name: "Main" });
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect(topBar).toBeInViewport();
  await expect(getSiteNavigation(page)).toHaveCount(0);
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  await expect(topBar).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect(topBar).not.toBeInViewport();
});

test("a saved theme applies to the site and its previews", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("app-theme:mode", "dark");
  });
  await gotoAndSettle(page, recipePath);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.frameLocator('iframe[title="App Shell"]').first().locator("html"),
  ).toHaveAttribute("data-theme", "dark");
});

test("phone menu opens from the name of the page and closes with Escape", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await gotoAndSettle(page, recipePath);
  await expect(getSiteNavigation(page)).not.toBeVisible();
  const button = page.getByRole("button", { name: "Menu, App Shell" });
  await waitForIslands(page.locator("header").first());
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "App Shell" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(menu.getByRole("button", { name: "Styles" })).toBeVisible();
  // The menu covers the page below the bar, which stays in reach. It moves
  // there as it fades in.
  const barBox = await button
    .locator("xpath=ancestor::header[1]")
    .boundingBox();
  const barBottom = (barBox?.y ?? 0) + (barBox?.height ?? 0);
  await expect
    .poll(async () => (await menu.boundingBox())?.y)
    .toBeCloseTo(barBottom, 0);
  const menuBox = await menu.boundingBox();
  expect(menuBox?.height).toBeCloseTo(phone.height - barBottom, 0);
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(button).toBeFocused();
});

test("phone menu leads to another page", async ({ page }) => {
  await page.setViewportSize(phone);
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  await waitForIslands(page.locator("header").first());
  await page.getByRole("button", { name: "Menu, ak-layer" }).click();
  await page
    .getByRole("dialog", { name: "Menu" })
    .getByRole("link", { name: "ak-frame" })
    .click();
  await expect(
    page.getByRole("heading", { name: "ak-frame", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  await expect(page.getByRole("dialog", { name: "Menu" })).not.toBeVisible();
  // The page under the menu can scroll again.
  await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
});

for (const { path, button } of [
  { path: "/", button: "Menu" },
  { path: recipePath, button: "Menu, App Shell" },
]) {
  test(`phone page ${path} has the link to Ariakit Plus only in the menu`, async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await gotoAndSettle(page, path);
    const header = page.locator("header").first();
    await waitForIslands(header);
    const link = header.getByRole("link", { name: "Plus", exact: true });
    await expect(link).toHaveCount(0);
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(link).toHaveAttribute("href", "/plus/");
  });
}

// Tab goes forward through links that come into view at the bottom, and
// Shift+Tab goes back to links that come into view under the sections.
for (const height of [500, 800]) {
  test(`going back through the site navigation hides no part of a link at ${height}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height });
    await gotoAndSettle(page, "/react/recipes/tooltip/");
    const navigation = getSiteNavigation(page);
    await waitForIslands(navigation);
    await navigation.getByRole("link", { name: "Pricing" }).focus();
    const recipes = navigation.getByRole("button", { name: "Recipes" });
    const getHidden = () =>
      recipes.evaluate((button) => {
        const { activeElement } = document;
        if (!activeElement || activeElement === button) return null;
        const { top } = activeElement.getBoundingClientRect();
        return button.getBoundingClientRect().bottom - top;
      });
    let links = 0;
    while (true) {
      await page.keyboard.press("Shift+Tab");
      const hidden = await getHidden();
      if (hidden == null) break;
      links += 1;
      expect(hidden).toBeLessThanOrEqual(0.5);
    }
    expect(links).toBeGreaterThan(10);
  });
}

test("an open phone menu doesn't lock a wider window", async ({ page }) => {
  await page.setViewportSize(phone);
  await gotoAndSettle(page, recipePath);
  await waitForIslands(page.locator("header").first());
  await page.getByRole("button", { name: "Menu, App Shell" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
  // Such as a tablet that a person turns.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
  await page.setViewportSize(phone);
  await expect(menu).toBeHidden();
});

test("phone contents open from the bar and close with a link", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  await waitForIslands(page.locator("header").first());
  await page.getByRole("button", { name: "On this page" }).click();
  const contents = page.getByRole("dialog", { name: "Contents" });
  await contents.getByRole("link", { name: "A color from your theme" }).click();
  await expect(contents).not.toBeVisible();
  const heading = page.getByRole("heading", {
    name: "A color from your theme",
  });
  await expect(heading).toBeInViewport();
  // The sticky bar doesn't cover the heading.
  const headingBox = await heading.boundingBox();
  const barBox = await page
    .getByRole("button", { name: "Menu, ak-layer" })
    .locator("xpath=ancestor::header[1]")
    .boundingBox();
  expect(headingBox?.y).toBeGreaterThan(barBox?.height ?? Infinity);
});

function getLineBoxes(lines: Locator) {
  return lines.evaluateAll((lines) =>
    lines.map((line) => {
      const { left, right, top, width } = line.getBoundingClientRect();
      return { left, right, top, width };
    }),
  );
}

test("table of contents in a narrow window is a rail of lines until it's used", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(toc);
  const link = toc.getByRole("link", { name: "Examples" });
  await expect(link).not.toBeInViewport();
  const rail = await getLineBoxes(toc.locator("[data-app-toc-rail] > span"));
  expect(rail).toHaveLength(await toc.getByRole("link").count());
  // The lines are close to each other, and end at one edge.
  expect(new Set(rail.map((box) => Math.round(box.right))).size).toBe(1);
  expect((rail[1]?.top ?? 0) - (rail[0]?.top ?? 0)).toBeLessThan(10);
  // An example that isn't on screen has a longer line than a heading that isn't
  // either, because it's a level deeper.
  expect(rail.at(-6)?.width).toBeGreaterThan(rail.at(-1)?.width ?? 0);
  // The closed panel leaves the pointer to the page below it.
  const isOnContents = (x: number, y: number) =>
    page.evaluate(
      ({ x, y }) =>
        !!document
          .elementFromPoint(x, y)
          ?.closest('[aria-label="On this page"]'),
      { x, y },
    );
  expect(await isOnContents(960, 450)).toBe(false);
  // Only the lines open it, and not the rest of the edge of the window.
  await page.mouse.move(1195, 200);
  await page.waitForTimeout(400);
  await expect(link).not.toBeInViewport();

  await openContents(page);
  await expect(link).toBeInViewport({ ratio: 1 });
  // At rest, the lines start at one edge. The ones of the sections in view go
  // past it. All of them end right before their labels. The list can still
  // slide in, so one read has the lines and the labels.
  const lines = await toc.locator("[data-app-toc-line]").evaluateAll((lines) =>
    lines.map((line) => {
      const { left, right } = line.getBoundingClientRect();
      const label = line.nextElementSibling?.getBoundingClientRect();
      return { left, gap: (label?.left ?? 0) - right };
    }),
  );
  const start = Math.max(...lines.map((box) => box.left));
  const atRest = lines.filter((box) => start - box.left < 0.5);
  expect(atRest.length).toBeGreaterThan(lines.length / 2);
  for (const { gap } of lines) {
    expect(gap).toBeCloseTo(8, 0);
  }
  // The panel covers the height of the screen.
  expect(await isOnContents(960, 895)).toBe(true);
  // The examples have the numbers of their cards, and long labels wrap.
  await expect(
    toc.getByRole("link", { name: "01 App Shell" }).getByText("01"),
  ).toBeInViewport();
  const cutOff = await toc
    .locator(".ui-nav-link-label")
    .evaluateAll(
      (labels) =>
        labels.filter((label) => label.scrollWidth > label.clientWidth).length,
    );
  expect(cutOff).toBe(0);

  await page.mouse.move(600, 400);
  await expect(link).not.toBeInViewport();
  // The keyboard opens it too.
  await link.focus();
  await page.keyboard.press("Tab");
  await expect(link).toBeInViewport({ ratio: 1 });
});

test("table of contents starts below the top bar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/tailwind/styles/ak-layer/", recipePath]) {
    await routePhotos(page);
    await gotoAndSettle(page, path);
    const plus = page
      .getByRole("main")
      .getByRole("link", { name: "Plus", exact: true });
    const plusBox = await plus.boundingBox();
    const tocBox = await page
      .getByRole("navigation", { name: "On this page" })
      .boundingBox();
    expect(tocBox?.y).toBeGreaterThanOrEqual(
      (plusBox?.y ?? Infinity) + (plusBox?.height ?? 0),
    );
  }
});

test("table of contents starts with the text of a page without examples", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/tailwind/styles/theming/");
  const label = page
    .getByRole("navigation", { name: "On this page" })
    .getByText("On this page");
  const text = page.getByText("Your colors, radii, and spacing");
  const [labelBox, textBox] = await Promise.all([
    label.boundingBox(),
    text.boundingBox(),
  ]);
  if (!labelBox || !textBox) throw new Error("A box is missing");
  // The label is smaller, so it's in the middle of the first line of text.
  expect(Math.abs(labelBox.y - textBox.y)).toBeLessThan(20);
});

test("table of contents shows behind the gallery as it scrolls away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(toc);
  const first = toc.getByRole("link").first();
  const last = toc.getByRole("link", { name: "Accessibility" });
  const lines = page.locator("[data-app-toc-strip] [data-app-toc-rail]");
  const gallery = page.locator("[data-tile-band]");
  const scrollGalleryEndTo = (top: number) =>
    gallery.evaluate((element, top) => {
      window.scrollBy(0, element.getBoundingClientRect().bottom - top);
    }, top);
  await scrollGalleryEndTo(1200);
  expect(await isUncovered(first)).toBe(false);
  expect(await isUncovered(last)).toBe(false);
  await expect(lines).toBeInViewport({ ratio: 1 });
  const place = await last.boundingBox();
  // The end of the gallery is in the middle of the list.
  await scrollGalleryEndTo(350);
  expect(await isUncovered(first)).toBe(false);
  expect(await isUncovered(last)).toBe(true);
  await scrollGalleryEndTo(-300);
  expect(await isUncovered(first)).toBe(true);
  await expect(lines).not.toBeInViewport();
  // Only the gallery moves.
  expect(await last.boundingBox()).toEqual(place);
});

test("pointing at the lines wipes the gallery off the table of contents", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(toc);
  await page.evaluate(() => window.scrollTo(0, 900));
  const first = toc.getByRole("link").first();
  const link = toc.getByRole("link", { name: "Placements" });
  expect(await isUncovered(link)).toBe(false);
  await openContents(page);
  // The pointer can go to a row.
  await link.hover();
  expect(await isUncovered(link)).toBe(true);
  await page.mouse.move(700, 450);
  await expect.poll(() => isUncovered(link)).toBe(false);
  // The gallery covers it again as smoothly as it went. A mask that doesn't
  // stay until the end, or doesn't move, would show the gallery at once.
  await openContents(page);
  const gallery = page.locator("[data-tile-band]");
  const getMask = () =>
    gallery.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        shown: style.maskImage !== "none",
        x: Number.parseFloat(style.maskPosition),
      };
    });
  await expect.poll(getMask).toEqual({ shown: true, x: 100 });
  await page.addStyleTag({
    content: `[data-tile-band] {
      transition-duration: 5s, 0s !important;
      transition-delay: 0s, 5s !important;
    }
    [data-app-toc-strip]::before {
      transition-delay: 5s !important;
    }`,
  });
  await page.mouse.move(700, 450);
  await expect.poll(async () => (await getMask()).x).toBeLessThan(90);
  const mask = await getMask();
  expect(mask.shown).toBe(true);
  expect(mask.x).toBeGreaterThan(0);
  // The pointer can go back before the end. The gallery is still over the link,
  // so `hover` would wait.
  const linkBox = await link.boundingBox();
  if (!linkBox) throw new Error("The link has no box");
  await page.mouse.move(linkBox.x + 80, linkBox.y + linkBox.height / 2);
  await expect.poll(async () => (await getMask()).x).toBeGreaterThan(mask.x);
  await page.mouse.move(700, 450);
  // The focus of the keyboard shows it too.
  await first.focus();
  await page.keyboard.press("Tab");
  await expect.poll(() => isUncovered(link)).toBe(true);
});

test("the way down to a card doesn't open the table of contents", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(toc);
  const button = page.getByRole("button", { name: "Copy prompt" }).first();
  const buttonBox = await button.boundingBox();
  const columnBox = await toc.boundingBox();
  if (!buttonBox) throw new Error("The button has no box");
  if (!columnBox) throw new Error("The table of contents has no box");
  // The end of the button is over the column of the table of contents.
  const x = buttonBox.x + buttonBox.width - 20;
  expect(x).toBeGreaterThan(columnBox.x);
  // Each step is a pixel, so the pointer skips no thin part of the column.
  const top = columnBox.y - 20;
  const bottom = buttonBox.y + buttonBox.height / 2;
  await page.mouse.move(x, top);
  await page.mouse.move(x, bottom, { steps: Math.ceil(bottom - top) });
  await expect(toc.locator("xpath=..")).not.toHaveAttribute(
    "data-app-toc-open",
  );
  expect(await isUncovered(button)).toBe(true);
});

test("the link to Ariakit Plus covers no row of a long table of contents", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await gotoAndSettle(page, "/tailwind/styles/migrating-to-v02/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(toc);
  await page.evaluate(() => window.scrollTo(0, 2000));
  const plus = await page
    .getByRole("main")
    .getByRole("link", { name: "Plus", exact: true })
    .boundingBox();
  const list = toc.locator(".ui-shell-sidebar-body");
  await list.evaluate((element) => element.scrollTo(0, 300));
  const box = await list.boundingBox();
  if (!plus || !box) throw new Error("A box is missing");
  expect(box.y).toBeGreaterThanOrEqual(plus.y + plus.height);
  expect(box.y + box.height).toBeLessThanOrEqual(700);
});

for (const width of [1100, 1366]) {
  test.describe(`on a touch screen of ${width}px`, () => {
    test.use({ hasTouch: true, isMobile: true });

    test("a tap on the lines opens the table of contents", async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoAndSettle(page, "/react/recipes/tooltip/");
      const toc = page.getByRole("navigation", { name: "On this page" });
      await waitForIslands(toc);
      await page.evaluate(() => window.scrollTo(0, 900));
      const link = toc.getByRole("link", { name: "Accessibility" });
      expect(await isUncovered(link)).toBe(false);
      const lines = page
        .locator("[data-app-toc-rail]")
        .filter({ visible: true });
      const box = await lines.boundingBox();
      if (!box) throw new Error("The lines have no box");
      const client = await page.context().newCDPSession(page);
      const point = { x: box.x + box.width - 24, y: box.y + box.height / 2 };
      // A finger stays for a moment, unlike the tap of Playwright. The list
      // must not open under it.
      const tapLines = async () => {
        await client.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [point],
        });
        await page.waitForTimeout(120);
        await client.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      };
      const getScrollY = () => page.evaluate(() => window.scrollY);
      const scrollY = await getScrollY();
      await tapLines();
      await expect.poll(() => isUncovered(link)).toBe(true);
      expect(await getScrollY()).toBe(scrollY);
      await page.touchscreen.tap(500, 450);
      await expect.poll(() => isUncovered(link)).toBe(false);
      await tapLines();
      await expect.poll(() => isUncovered(link)).toBe(true);
      // The gallery is still over the list at this example.
      const example = toc.getByRole("link", { name: "02 Keyboard Shortcuts" });
      await example.tap();
      await expect(
        page.getByRole("heading", { name: "Keyboard Shortcuts" }),
      ).toBeInViewport();
      await expect.poll(() => isUncovered(example)).toBe(false);
      // A mouse opens it again, without a press first.
      await page.mouse.move(point.x, point.y - 40);
      await expect.poll(() => isUncovered(example)).toBe(true);
      await page.mouse.move(500, 450);
      await expect.poll(() => isUncovered(example)).toBe(false);
    });

    test("a scroll that starts on the lines leaves the table of contents closed", async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoAndSettle(page, "/react/recipes/tooltip/");
      const toc = page.getByRole("navigation", { name: "On this page" });
      await waitForIslands(toc);
      await page.evaluate(() => window.scrollTo(0, 900));
      const client = await page.context().newCDPSession(page);
      for (const y of [600, 560, 500, 420, 340, 260]) {
        await client.send("Input.dispatchTouchEvent", {
          type: y === 600 ? "touchStart" : "touchMove",
          touchPoints: [{ x: width - 24, y: y - 120 }],
        });
        await flushFrames(page);
      }
      await client.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(1000);
      const column = toc.locator("xpath=..");
      await expect(column).not.toHaveAttribute("data-app-toc-open");
    });
  });
}

test("a focused row of the table of contents stays in view after Back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/avatar/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(getSiteNavigation(page));
  await getSiteNavigation(page).getByRole("link", { name: "Tooltip" }).click();
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Tooltip");
  await toc.getByRole("link").first().focus();
  await page.keyboard.press("Tab");
  const row = toc.getByRole("link", { name: "Examples" });
  await expect(row).toBeFocused();
  await expect.poll(() => isUncovered(row)).toBe(true);
  await page.goBack();
  await expect(title).toHaveText("Avatar");
  // The list stays across pages, and so does its focus.
  await expect(row).toBeFocused();
  await expect.poll(() => isUncovered(row)).toBe(true);
});

test("the link to Ariakit Plus stays in the corner as the page scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, recipePath);
  const link = page
    .getByRole("main")
    .getByRole("link", { name: "Plus", exact: true });
  await expect(link).toHaveAttribute("href", "/plus/");
  const place = await link.boundingBox();
  await page.evaluate(() => window.scrollTo(0, 1500));
  expect(await link.boundingBox()).toEqual(place);
  // Nothing paints over it, and it covers no example.
  expect(await isUncovered(link)).toBe(true);
  const grid = await page.locator(".preview-grid").first().boundingBox();
  if (!place || !grid) throw new Error("A box is missing");
  expect(place.x).toBeGreaterThan(grid.x + grid.width);
  await expect(
    getSiteNavigation(page).getByRole("link", { name: "Plus", exact: true }),
  ).toHaveCount(0);
  // The top bar of a page without the site navigation has it in the same place.
  await gotoAndSettle(page, "/pricing/");
  const barLink = page
    .getByRole("banner")
    .getByRole("link", { name: "Plus", exact: true });
  expect(await barLink.boundingBox()).toEqual(place);
});

test("table of contents has the longest line for the heading that a link leads to", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  await waitForIslands(toc);
  const links = await toc.getByRole("link").allTextContents();
  const index = links.indexOf("A color from your theme");
  const lines = toc.locator("[data-app-toc-line]");
  const getWidth = async (index: number) =>
    (await getLineBoxes(lines))[index]?.width ?? 0;
  // The lines of the headings below the screen have their shortest length,
  // 16px, and the one being read is 10px longer.
  const shortest = await getWidth(links.length - 1);
  await toc.getByRole("link", { name: "A color from your theme" }).click();
  await expect
    .poll(async () => (await getWidth(index)) - shortest)
    .toBeCloseTo(10, 0);
  // The line of the next heading is shorter with its distance, and the one of
  // the last heading is gone from the screen.
  expect(await getWidth(index + 1)).toBeLessThan(await getWidth(index));
  expect(await getWidth(index - 1)).toBeCloseTo(shortest, 0);
  // The line shrinks as the section leaves.
  await page.mouse.move(700, 400);
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 60);
      return (await getWidth(index)) - shortest;
    })
    .toBeLessThan(8);
});

// The app shell in the frame shows its sidebar only in a wide card.
test("a preview page away from the screen takes the width of a wider window once, without transitions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await gotoAndSettle(page, recipePath);
  const iframe = page.locator('iframe[title="App Shell"]');
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  const sidebar = frame.getByRole("navigation", {
    name: "Guides",
    includeHidden: true,
  });
  await expect(sidebar).toBeHidden();
  await page.locator('iframe[title="Dashboard"]').scrollIntoViewIfNeeded();
  await expect(iframe).not.toBeInViewport();
  const resizeCount = await countFrameResizes(frame);
  const expectWidths = await recordFrameWidths(frame, sidebar.locator(".."));
  await expectWidths("0");

  await page.setViewportSize({ width: 1512, height: 900 });
  // A frame tries to take its new size two animation frames after the last
  // resize, which must happen while it is away from the screen.
  await flushFrames(page);
  const box = await iframe.boundingBox();
  const bottom = (box?.y ?? 0) + (box?.height ?? 0);
  expect(bottom).toBeLessThan(-Number.parseFloat(PREVIEW_FRAME_MARGIN));
  await expect(resizeCount).toHaveText("0");
  expect(await getUnfilledFrameWidth(iframe)).toBeGreaterThan(0);

  await iframe.scrollIntoViewIfNeeded();
  await expect.poll(() => getUnfilledFrameWidth(iframe)).toBe(0);
  await expect(resizeCount).toHaveText("1");
  await expectWidths("0 256");
});
