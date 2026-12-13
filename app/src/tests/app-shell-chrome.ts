/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { query } from "@ariakit/test/playwright";
import type { FrameLocator, Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { PREVIEW_FRAME_MARGIN } from "#app/lib/preview-frames.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

type Query = ReturnType<typeof query>;

const recipePath = "/react/recipes/app-shell/";

// Each load of the recipe page loads several App Shell previews and hydrates
// the preview cards near the viewport, which keeps a slow runner busy for
// seconds. A test that loads the page twice and changes the mode of the site
// and its previews can take the whole default budget on CI, so it gets twice
// the budget.
// https://github.com/ariakit/ariakit/issues/8009
function allowTwoPageLoads() {
  test.setTimeout(test.info().timeout * 2);
}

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

test("site navigation collapses and stays collapsed after reload", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const toggle = q.button("Toggle navigation");
  const navigation = q.navigation("Site");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(query(navigation).link("App Shell")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(navigation).not.toBeVisible();
  await page.reload();
  await expect(q.button("Toggle navigation")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(q.navigation("Site")).not.toBeVisible();
});

test("saved panel states apply before the panels render", async ({ page }) => {
  // Long pages paint while they parse, so a saved state that applies after a
  // panel has content can paint the panel in its default state, animate it, and
  // move the painted content.
  // https://github.com/ariakit/ariakit/issues/8146
  await page.addInitScript(() => {
    localStorage.setItem("app-panel:app-navigation", "false");
    localStorage.setItem("app-panel:app-theme", "true");
    const ids = ["app-navigation", "app-theme"];
    const states: Record<string, boolean | string | null> = {};
    // Records each panel state when the first element other than a script
    // enters the panel, or null when the panel comes after the main content.
    const observer = new MutationObserver(() => {
      for (const id of ids) {
        if (id in states) continue;
        const panel = document.getElementById(id);
        if (!panel?.querySelector(":scope > :not(script)")) continue;
        const main = document.querySelector("main");
        const position = main?.compareDocumentPosition(panel) ?? 0;
        const afterMain = !!(position & Node.DOCUMENT_POSITION_FOLLOWING);
        states[id] = afterMain ? null : panel.hasAttribute("data-open");
      }
      if (Object.keys(states).length < ids.length) return;
      // The toggles must follow the restored panels before the main content.
      if (!document.querySelector("main")) return;
      for (const id of ids) {
        const selector = `[data-shell-toggle][aria-controls="${id}"]`;
        const toggle = document.querySelector(selector);
        states[`${id}-toggle`] = toggle?.getAttribute("aria-expanded") ?? null;
      }
      observer.disconnect();
      const keys = ids.flatMap((id) => [id, `${id}-toggle`]);
      const entries = keys.map((key) => [key, states[key]]);
      const json = JSON.stringify(Object.fromEntries(entries));
      document.documentElement.dataset.panelStates = json;
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto(recipePath);
  await expect(page.locator("html")).toHaveAttribute(
    "data-panel-states",
    JSON.stringify({
      "app-navigation": false,
      "app-navigation-toggle": "false",
      "app-theme": true,
      "app-theme-toggle": "true",
    }),
  );
});

test("site navigation marks the page without a trailing slash", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath.replace(/\/$/, ""));
  await expect(query(q.navigation("Site")).link("App Shell")).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("site navigation marks the component on its API reference pages", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, "/react/components/separator/separator/");
  await expect(query(q.navigation("Site")).link("Separator")).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("site navigation describes each page with its example count", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const navigation = query(q.navigation("Site"));
  await expect(navigation.link("App Shell")).toHaveAccessibleDescription(
    /^\d+ examples$/,
  );
  await expect(navigation.link("Combobox Group")).toHaveAccessibleDescription(
    /^\d+ examples?$/,
  );
});

test("site navigation groups the recipes by category", async ({ page, q }) => {
  await gotoAndSettle(page, recipePath);
  const navigation = query(q.navigation("Site"));
  const forms = query(navigation.group("Forms"));
  await expect(forms.link("Checkbox")).toBeVisible();
  await expect(forms.link("Text Field")).toBeVisible();
  await expect(forms.link("App Shell")).toHaveCount(0);
  await expect(
    query(navigation.group("Layout")).link("App Shell"),
  ).toBeVisible();
});

test("site navigation shows an icon before each recipe label", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const navigation = query(q.navigation("Site"));
  // Only recipe links sit in a category group.
  const links = await query(navigation.group()).link().all();
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    await expect(link.locator("svg")).toHaveCount(1);
  }
  // The exact name shows that the icon stays out of the link name, which is the
  // page title, and the icon comes before the label.
  const checkbox = navigation.link("Checkbox");
  const [icon, label] = await Promise.all([
    checkbox.locator("svg").boundingBox(),
    query(checkbox).text("Checkbox").boundingBox(),
  ]);
  expect(icon?.x).toBeLessThan(label?.x ?? Number.NaN);
});

test("site navigation lists only the pages of the current section", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const recipeNavigation = query(q.navigation("Site"));
  await expect(recipeNavigation.link("App Shell")).toBeVisible();
  await expect(recipeNavigation.link("Separator")).toHaveCount(0);
  await gotoAndSettle(page, "/react/components/separator/");
  const componentNavigation = query(q.navigation("Site"));
  await expect(componentNavigation.link("Separator")).toBeVisible();
  await expect(componentNavigation.link("App Shell")).toHaveCount(0);
});

test("site navigation opens one group at a time", async ({ page, q }) => {
  await gotoAndSettle(page, "/react/components/getting-started/");
  const navigation = query(q.navigation("Site"));
  const components = navigation.button("Components");
  const guides = navigation.button("Guides");
  // The group of the current page starts open.
  await expect(guides).toHaveAttribute("aria-expanded", "true");
  await expect(components).toHaveAttribute("aria-expanded", "false");
  await expect(navigation.link("Getting Started")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(navigation.link("Separator")).not.toBeVisible();
  // Astro removes the ssr attribute once the island hydrates, and the buttons
  // ignore clicks before that.
  await expect(q.navigation("Site").locator("astro-island[ssr]")).toHaveCount(
    0,
  );
  await components.click();
  await expect(components).toHaveAttribute("aria-expanded", "true");
  await expect(guides).toHaveAttribute("aria-expanded", "false");
  await expect(navigation.link("Separator")).toBeVisible();
  await expect(navigation.link("Getting Started")).not.toBeVisible();
});

test("site navigation fills the sidebar with the open group", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const sidebar = await q.navigation("Site").boundingBox();
  const guides = await query(q.navigation("Site"))
    .button("Guides")
    .boundingBox();
  expect(sidebar).not.toBeNull();
  expect(guides).not.toBeNull();
  if (!sidebar || !guides) return;
  // The open Components group pushes the closed Guides group to the bottom.
  expect(guides.y + guides.height).toBeCloseTo(sidebar.y + sidebar.height, -1);
});

test("site navigation links take the lg radius of an option", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, "/react/components/getting-started/");
  const links = [
    // The corner of a navigation is the lg radius plus its padding and border,
    // so its links get lg.
    query(q.navigation("Main")).link("Recipes"),
    // The sections of the sidebar paint square corners, so their rows keep lg.
    query(q.navigation("Site")).link("Getting Started"),
    // The table of contents is a navigation too.
    query(q.navigation("On this page")).link("Installation"),
  ];
  // lg is two theme radius steps: 7px at the 14px text of the site.
  for (const link of links) {
    await expect(link).toHaveCSS("border-top-left-radius", "7px");
  }
  // The Round theme radius doubles the step.
  await q.button("Theme", { exact: true }).click();
  await query(q.radiogroup("Radius")).radio("Round").click();
  await query(q.complementary("Theme")).button("Close theme").click();
  for (const link of links) {
    await expect(link).toHaveCSS("border-top-left-radius", "14px");
  }
});

test("site navigation centers the current page bar before its row", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const sidebar = q.navigation("Site");
  const row = query(sidebar).link("App Shell");
  // The bar is a decorative, hidden element, so only its box can be queried.
  const bar = row.locator(".ui-bar");
  const getOffsets = async () => {
    const [sidebarBox, rowBox, barBox] = await Promise.all([
      sidebar.boundingBox(),
      row.boundingBox(),
      bar.boundingBox(),
    ]);
    if (!sidebarBox || !rowBox || !barBox) return null;
    const gapCenter = (rowBox.x - sidebarBox.x) / 2;
    const barCenter = barBox.x + barBox.width / 2 - sidebarBox.x;
    return Math.abs(barCenter - gapCenter);
  };
  await expect.poll(getOffsets).toBeLessThan(0.5);
});

test("top bar current section bar covers the header's bottom edge", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const main = q.navigation("Main");
  const header = page.locator(".ui-shell-header", { has: main });
  // The bar is a decorative, hidden element, so only its box can be queried.
  const bar = query(main).link("Recipes").locator(".ui-bar");
  await expect(header).toHaveCSS("border-bottom-width", "1px");
  await expect
    .poll(async () => {
      const [headerBox, barBox] = await Promise.all([
        header.boundingBox(),
        bar.boundingBox(),
      ]);
      if (!headerBox || !barBox) return null;
      return barBox.y + barBox.height - headerBox.y - headerBox.height;
    })
    .toBeCloseTo(0, 0);
  // The navigation reaches over the edge, so it doesn't clip the bar there or
  // scroll to it.
  await expect
    .poll(async () => {
      const [headerBox, mainBox] = await Promise.all([
        header.boundingBox(),
        main.boundingBox(),
      ]);
      if (!headerBox || !mainBox) return null;
      return mainBox.y + mainBox.height - headerBox.y - headerBox.height;
    })
    .toBeCloseTo(0, 0);
  await expect
    .poll(() => main.evaluate((node) => node.scrollHeight - node.clientHeight))
    .toBe(0);
});

test("home page renders without the site navigation", async ({ page, q }) => {
  await gotoAndSettle(page, "/");
  await expect(q.heading("Ariakit")).toBeVisible();
  await expect(q.navigation("Site")).toHaveCount(0);
  await expect(q.button("Toggle navigation")).toHaveCount(0);
});

// The sections have no pages, so the top bar links each one to the first entry
// of the site navigation.
for (const { name, from } of [
  { name: "Recipes", from: "/react/components/separator/" },
  { name: "Components", from: recipePath },
]) {
  test(`top bar links ${name} to its first entry`, async ({ page, q }) => {
    await gotoAndSettle(page, from);
    const main = query(q.navigation("Main"));
    await expect(main.link(name)).not.toHaveAttribute("aria-current");
    await main.link(name).click();
    await expect(main.link(name)).toHaveAttribute("aria-current", "page");
    const site = query(q.navigation("Site"));
    await expect(site.link().first()).toHaveAttribute("aria-current", "page");
  });
}

// The top bar renders its navigation in the middle track without a center part.
// Side tracks that fit their parts would move it next to the logo.
// https://github.com/ariakit/ariakit/issues/8474
test("top bar keeps its navigation on the middle of the bar", async ({
  page,
  q,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, recipePath);
  const nav = q.navigation("Main");
  await expect(nav).toBeVisible();
  const header = nav.locator("xpath=ancestor::header[1]");
  const links = query(nav).link();
  // The navigation can stretch across the middle track, so the links show where
  // its content sits.
  const getCenterOffset = async () => {
    const [firstBox, lastBox, headerBox] = await Promise.all([
      links.first().boundingBox(),
      links.last().boundingBox(),
      header.boundingBox(),
    ]);
    if (!firstBox || !lastBox || !headerBox) return Number.POSITIVE_INFINITY;
    const linksCenter = (firstBox.x + lastBox.x + lastBox.width) / 2;
    const headerCenter = headerBox.x + headerBox.width / 2;
    return Math.abs(linksCenter - headerCenter);
  };
  await expect.poll(getCenterOffset).toBeLessThan(1);
});

test("guide pages name their group without a link", async ({ page, q }) => {
  await gotoAndSettle(page, "/react/components/getting-started/");
  const guides = query(q.navigation("Guides"));
  await expect(guides.text("Components")).toBeVisible();
  await expect(guides.link("Components")).toHaveCount(0);
  await expect(guides.link("Getting Started")).toHaveAttribute(
    "aria-current",
    "page",
  );
});

// Astro renders the main and footer navigations without script, so they leave
// out the scroll buttons, which would do nothing there.
test("site navigations without script render no scroll buttons", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const options = { includeHidden: true };
  for (const name of ["Main", "Footer"]) {
    const root = query(q.navigation(name, options).locator(".."));
    await expect(q.navigation(name, options)).toHaveCount(1);
    await expect(root.button("Scroll backward", options)).toHaveCount(0);
    await expect(root.button("Scroll forward", options)).toHaveCount(0);
  }
});

test("theme panel applies a mode to the site and its previews", async ({
  page,
  q,
}) => {
  allowTwoPageLoads();
  await gotoAndSettle(page, recipePath);
  const root = page.locator("html");
  const preview = page
    .frameLocator('iframe[title="App Shell"]')
    .first()
    .locator("html");
  await q.button("Theme", { exact: true }).click();
  const theme = query(q.complementary("Theme"));
  const mode = query(q.radiogroup("Mode"));
  await expect(mode.radio("System")).toHaveAttribute("aria-checked", "true");
  await mode.radio("Dark").click();
  await expect(mode.radio("Dark")).toHaveAttribute("aria-checked", "true");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(preview).toHaveAttribute("data-theme", "dark");
  // The options form a radio group, so arrow keys move focus between them.
  await page.keyboard.press("ArrowLeft");
  await expect(mode.radio("Light")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(mode.radio("Light")).toHaveAttribute("aria-checked", "true");
  await expect(root).toHaveAttribute("data-theme", "light");
  await theme.button("Close theme").click();
  await expect(q.complementary("Theme")).not.toBeVisible();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(preview).toHaveAttribute("data-theme", "light");
  await q.button("Theme", { exact: true }).click();
  await theme.button("Reset").click();
  await expect(mode.radio("System")).toHaveAttribute("aria-checked", "true");
  await expect(root).not.toHaveAttribute("data-theme");
  await expect(preview).not.toHaveAttribute("data-theme");
});

// The theme panel narrows the gallery cards, and Chrome lays out the nested
// grids of the shell around each card. Size containers in the carousel buttons,
// and a container query flip in an inline gallery example, once made this
// layout take from 25 seconds to minutes on these pages.
// https://issues.chromium.org/issues/578117951
for (const pagePath of ["/react/recipes/carousel/", "/react/recipes/tabs/"]) {
  test(`theme panel opens on ${pagePath} without stalling the layout`, async ({
    page,
    q,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoAndSettle(page, pagePath);
    await q.button("Theme", { exact: true }).click();
    // The panel column reaches its width, and the table of contents leaves the
    // accessibility tree, when the folds end.
    await expect(q.complementary("Theme").locator("..")).toHaveCSS(
      "width",
      "320px",
    );
    await expect(q.navigation("On this page")).toBeHidden();
  });
}

test("theme panel tints the canvas of the site and its previews", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const root = page.locator("html");
  const preview = page
    .frameLocator('iframe[title="App Shell"]')
    .first()
    .locator("html");
  const getCanvas = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await q.button("Theme", { exact: true }).click();
  const canvas = query(q.radiogroup("Canvas"));
  const mode = query(q.radiogroup("Mode"));
  await mode.radio("Light").click();
  const lightDefault = await getCanvas();
  await canvas.radio("Warm").click();
  await expect(root).toHaveAttribute("data-canvas", "warm");
  await expect(preview).toHaveAttribute("data-canvas", "warm");
  await expect.poll(getCanvas).not.toBe(lightDefault);
  // Each canvas has a dark variant, so the tint follows the mode.
  const lightWarm = await getCanvas();
  await mode.radio("Dark").click();
  await expect.poll(getCanvas).not.toBe(lightWarm);
  const darkWarm = await getCanvas();
  await canvas.radio("Default").click();
  await expect(root).not.toHaveAttribute("data-canvas");
  await expect.poll(getCanvas).not.toBe(darkWarm);
  await query(q.complementary("Theme")).button("Reset").click();
});

test("theme panel follows choices from another tab", async ({
  context,
  page,
  q,
}) => {
  allowTwoPageLoads();
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  const mode = query(q.radiogroup("Mode"));
  await expect(mode.radio("System")).toHaveAttribute("aria-checked", "true");
  const otherPage = await context.newPage();
  await gotoAndSettle(otherPage, recipePath);
  const other = query(otherPage);
  // The other tab restores the open panel from storage.
  await expect(other.complementary("Theme")).toBeVisible();
  await query(other.radiogroup("Mode")).radio("Dark").click();
  await expect(mode.radio("Dark")).toHaveAttribute("aria-checked", "true");
  await query(other.complementary("Theme")).button("Reset").click();
  await expect(mode.radio("System")).toHaveAttribute("aria-checked", "true");
});

test("theme panel moves focus to Close theme and back when it closes", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  const themeButton = q.button("Theme", { exact: true });
  const closeButton = query(q.complementary("Theme")).button("Close theme");
  await themeButton.click();
  await expect(closeButton).toBeFocused();
  await closeButton.press("Enter");
  await expect(q.complementary("Theme")).not.toBeVisible();
  await expect(themeButton).toBeFocused();
});

test("theme panel keeps focus on the page when it opens on load", async ({
  page,
  q,
}) => {
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  await expect(q.complementary("Theme")).toBeVisible();
  // The reload restores the open panel while the page parses, and the layout
  // script runs before the load event, so focus has its final place when the
  // reload resolves.
  await page.reload();
  await expect(q.complementary("Theme")).toBeVisible();
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  expect(focused).toBe("BODY");
});

test("theme panel applies a mode when storage is blocked", async ({
  page,
  q,
}) => {
  // Browsers throw on storage access when the user blocks site data.
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage is blocked", "SecurityError");
      },
    });
  });
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  const mode = query(q.radiogroup("Mode"));
  await mode.radio("Dark").click();
  await expect(mode.radio("Dark")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("theme panel applies a mode after storage recovers", async ({
  page,
  q,
}) => {
  // Storage can reject a write once, for example when it is over its quota.
  await page.addInitScript(() => {
    // oxlint-disable-next-line typescript/unbound-method -- called with the storage as the receiver
    const setItem = Storage.prototype.setItem;
    let failed = false;
    Storage.prototype.setItem = function (key, value) {
      if (!failed && key.startsWith("app-theme:")) {
        failed = true;
        throw new DOMException("Storage is full", "QuotaExceededError");
      }
      setItem.call(this, key, value);
    };
  });
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  const mode = query(q.radiogroup("Mode"));
  await mode.radio("Dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await mode.radio("Light").click();
  await expect(mode.radio("Light")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("theme panel keeps the accent and its color together after a failed write", async ({
  page,
  q,
}) => {
  // Storage can reject a write once, for example when it is over its quota.
  await page.addInitScript(() => {
    // oxlint-disable-next-line typescript/unbound-method -- called with the storage as the receiver
    const setItem = Storage.prototype.setItem;
    let failed = false;
    Storage.prototype.setItem = function (key, value) {
      if (!failed && key.startsWith("app-theme:")) {
        failed = true;
        throw new DOMException("Storage is full", "QuotaExceededError");
      }
      setItem.call(this, key, value);
    };
  });
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  const accent = query(q.radiogroup("Accent"));
  await accent.radio("Violet").click();
  await expect(accent.radio("Violet")).toHaveAttribute("aria-checked", "true");
  const root = page.locator("html");
  const getBrand = () =>
    root.evaluate((node) => node.style.getPropertyValue("--color-brand"));
  await expect.poll(getBrand).not.toBe("");
  // The choice did not persist, so a reload shows the default accent with the
  // default color instead of the default accent with the new color.
  await page.reload();
  await expect(accent.radio("Blue")).toHaveAttribute("aria-checked", "true");
  await expect.poll(getBrand).toBe("");
});

test("theme panel follows another tab after a failed write", async ({
  context,
  page,
  q,
}) => {
  allowTwoPageLoads();
  await page.addInitScript(() => {
    // oxlint-disable-next-line typescript/unbound-method -- called with the storage as the receiver
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("app-theme:")) {
        throw new DOMException("Storage is full", "QuotaExceededError");
      }
      setItem.call(this, key, value);
    };
  });
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  const mode = query(q.radiogroup("Mode"));
  await mode.radio("Dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const otherPage = await context.newPage();
  await gotoAndSettle(otherPage, recipePath);
  const other = query(otherPage);
  await expect(other.complementary("Theme")).toBeVisible();
  await query(other.radiogroup("Mode")).radio("Light").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(mode.radio("Light")).toHaveAttribute("aria-checked", "true");
  await query(other.complementary("Theme")).button("Reset").click();
});

test("theme button keeps its name when the panel narrows the page", async ({
  page,
  q,
}) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await gotoAndSettle(page, recipePath);
  await q.button("Theme", { exact: true }).click();
  await expect(q.complementary("Theme")).toBeVisible();
  // The panel opens with a width transition, so the label hides only after it
  // ends. The reload restores the open panel without the transition.
  await page.reload();
  await expect(q.complementary("Theme")).toBeVisible();
  // The open panel narrows the inner shell, which hides the visible label.
  await expect(q.button("Theme", { exact: true })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("phone menu opens a navigation drawer", async ({ page, q }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, recipePath);
  await expect(q.navigation("Site")).not.toBeVisible();
  const menuButton = q.button("Open menu");
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  const menu = query(q.navigation("Menu"));
  // A visible link can still be clipped to nothing by its disclosure content.
  await expect(menu.link("Combobox Group")).toBeInViewport();
  await menu.button("Close menu").click();
  await expect(q.navigation("Menu")).not.toBeVisible();
});

test("phone menu marks only the page entry on a recipe page", async ({
  page,
  q,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, recipePath);
  await q.button("Open menu").click();
  const menu = q.navigation("Menu");
  await expect(query(menu).link("App Shell")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(query(menu).link("Recipes")).not.toHaveAttribute("aria-current");
  await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
});

test("phone menu moves focus and closes with Escape", async ({ page, q }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, recipePath);
  const menuButton = q.button("Open menu");
  await menuButton.click();
  await expect(q.button("Close menu")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(q.navigation("Menu")).not.toBeVisible();
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(menuButton).toBeFocused();
  await menuButton.click();
  await q.button("Close menu").click();
  await expect(menuButton).toBeFocused();
});

test("phone menu holds the theme options", async ({ page, q }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, recipePath);
  // The full-height theme panel would leave no room for the page on phones.
  await expect(q.button("Theme", { exact: true })).not.toBeVisible();
  await q.button("Open menu").click();
  const mode = query(q.navigation("Menu")).radiogroup("Mode");
  await query(mode).radio("Dark").click();
  await expect(query(mode).radio("Dark")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await query(mode).radio("System").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
});

test("site sidebars hold one navigation landmark each", async ({ page, q }) => {
  await gotoAndSettle(page, recipePath);
  // Astro renders the sidebars, and their rows hydrate as separate islands, so
  // the Nav and the Toc in them opt out of their own landmarks.
  const site = query(q.navigation("Site"));
  await expect(site.link("App Shell")).toBeVisible();
  await expect(site.navigation()).toHaveCount(0);
  const toc = query(q.navigation("On this page"));
  await expect(toc.link("Overview")).toBeVisible();
  await expect(toc.navigation()).toHaveCount(0);
});

test("table of contents marks the section in view", async ({ page, q }) => {
  await gotoAndSettle(page, recipePath);
  const toc = query(q.navigation("On this page"));
  // The table of contents marks the current section after its island hydrates.
  const island = q.navigation("On this page").locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // The page title is current before the examples heading reaches the top.
  const title = q.navigation("On this page").locator('a[href="#top"]');
  await expect(title).toHaveText("App Shell");
  await expect(title).toHaveAttribute("aria-current", "location");
  await expect(toc.link("Overview")).not.toHaveAttribute("aria-current");
  // The sections after the gallery are too short to reach the top. At the end
  // of the page, the activation line has slid down past the last heading.
  await toc.link("Components").click();
  await expect(toc.link("Components")).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(toc.link("Overview")).not.toHaveAttribute("aria-current");
  // A click on the earlier section also scrolls to the end, so the current
  // section follows the scroll and stays the last one.
  await toc.link("Overview").click();
  await expect(toc.link("Components")).toHaveAttribute(
    "aria-current",
    "location",
  );
  // Scrolling up from the end slides the line back up, past the earlier
  // heading.
  await expect
    .poll(
      async () => {
        await page.mouse.wheel(0, -40);
        return toc.link("Overview").getAttribute("aria-current");
      },
      { intervals: [50] },
    )
    .toBe("location");
  await expect(toc.link("Components")).not.toHaveAttribute("aria-current");
});

test("table of contents keeps the page content in place while the page loads", async ({
  page,
  q,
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
  // The table comes after the site navigation in a document of more than 1 MB.
  // A busy runner can take over the default 5 seconds to download and parse it.
  await expect(q.navigation("On this page")).toBeVisible({ timeout: 20_000 });
  // A table of contents that arrives after the content narrows it in the frame
  // that renders the table, which the counter records on the next frame.
  await flushFrames(page);
  await expect(page.locator("#layout-count")).toHaveText("1 1 1");
});

test("table of contents lists the gallery examples", async ({ page, q }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const toc = query(q.navigation("On this page"));
  const island = q.navigation("On this page").locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // The examples heading is hidden in the page, and the card titles are
  // headings under it, with the same links as the other headings.
  await expect(q.heading("Examples", { level: 2 })).toHaveClass(/sr-only/);
  const cardTitle = query(q.region("Keyboard Shortcuts")).heading(
    "Keyboard Shortcuts",
    { level: 3 },
  );
  await expect(query(cardTitle).link("Keyboard Shortcuts")).toHaveAttribute(
    "href",
    "#shortcuts",
  );
  // The card titles nest under the examples link, and the other headings follow
  // it.
  const examples = query(
    toc.listitem().filter({ has: q.link("Examples", { exact: true }) }),
  );
  await expect(examples.link("02 Keyboard Shortcuts")).toBeVisible();
  await expect(examples.link("Overview")).toHaveCount(0);
  // The examples are a tile map, in a list that stays unordered. A cell shows
  // the number of its tile, and its name is the number and the title. No row
  // gets a dot.
  await expect(examples.list()).toHaveJSProperty("tagName", "UL");
  await expect(
    query(toc.link("02 Keyboard Shortcuts")).text("02", { exact: true }),
  ).toBeVisible();
  await expect(
    toc.link("02 Keyboard Shortcuts").locator(".ui-toc-link-marker"),
  ).toBeHidden();
  await expect(
    toc.link("Overview").locator(".ui-toc-link-marker"),
  ).toBeHidden();

  await query(cardTitle).link("Keyboard Shortcuts").click();
  await expect(page).toHaveURL(/#shortcuts$/);
  await expect(toc.link("02 Keyboard Shortcuts")).toHaveAttribute(
    "aria-current",
    "location",
  );
  // Cards side by side share a row, so their titles reach the top together. The
  // one that a link scrolled to is current.
  await toc.link(/^\d+ Truncated Text$/).click();
  await expect(toc.link(/^\d+ Truncated Text$/)).toHaveAttribute(
    "aria-current",
    "location",
  );
  // The link moves focus to the card, as a click on it does, so its preview
  // scrolls.
  const getCard = (title: string) =>
    q.region(title, { exact: true }).locator("[data-preview-card]");
  await expect(getCard("Truncated Text")).toBeFocused();
  // Scrolling on starts from the clicked card, without going back to the first
  // card of its row. The pointer stays over the header, since the focused card
  // would take the wheel.
  const current = q.navigation("On this page").locator("[aria-current]");
  // The name of a cell of the tile map starts with the number of its tile. The
  // title alone is the visually hidden text.
  const getCurrentTitle = () =>
    current.evaluate((element) => {
      const title = element.querySelector(".sr-only") ?? element;
      return title.textContent;
    });
  const visited = new Set<string | null>();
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
  await toc.link(/^\d+ Disabled Action$/).click();
  await expect(toc.link(/^\d+ Disabled Action$/)).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(toc.link(/^\d+ Truncated Text$/)).not.toHaveAttribute(
    "aria-current",
  );
  // A preview frame becomes active too, and a card far below takes focus before
  // it hydrates, and then becomes active.
  await q.navigation("On this page").locator('a[href="#tooltip"]').click();
  await expect(getCard("Tooltip")).toBeFocused();
  await expect(
    page.locator('iframe[title="Tooltip"]').contentFrame().locator("html"),
  ).toHaveAttribute("data-preview-active", "");
  await toc.link(/^\d+ Placements$/).click();
  await expect(getCard("Placements")).toBeFocused();
  await expect(
    q.region("Placements", { exact: true }).locator("astro-island").first(),
  ).not.toHaveAttribute("ssr");

  // The examples link scrolls to the top of the gallery.
  await toc.link("Examples", { exact: true }).click();
  await expect(toc.link("Examples", { exact: true })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(q.region("Tooltip", { exact: true })).toBeInViewport();
  await expect(q.heading("Tooltip", { level: 1 })).not.toBeInViewport();

  // The page title links to the top of the page.
  const title = q.navigation("On this page").locator('a[href="#top"]');
  await title.click();
  await expect(title).toHaveAttribute("aria-current", "location");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("table of contents marks the second tile of a gallery row", async ({
  page,
  q,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const toc = query(q.navigation("On this page"));
  const island = q.navigation("On this page").locator("astro-island");
  await expect(island).not.toHaveAttribute("ssr");
  // At this width, the Password Visibility Toggle tile is the second tile of
  // its row, so its section starts at the same top as the tile before it. The
  // link marks the tile that it goes to, not the first tile of the row.
  await toc.link(/^\d+ Password Visibility Toggle$/).click();
  await expect(toc.link(/^\d+ Password Visibility Toggle$/)).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(
    q.region("Password Visibility Toggle", { exact: true }),
  ).toBeInViewport();
});

// The theme panel sends its radius to the preview pages, so the controls of an
// app shell in a gallery tile follow it.
test("app shells in gallery tiles follow the theme radius", async ({
  page,
  q,
}) => {
  // The toggle button in the frame shows only at wide shell widths.
  await page.setViewportSize({ width: 1600, height: 900 });
  await gotoAndSettle(page, recipePath);
  const iframe = page.locator('iframe[title="App Shell"]');
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  const button = query(frame).button("Toggle navigation");
  const getButtonRadius = () =>
    button.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).borderTopLeftRadius),
    );
  await expect.poll(getButtonRadius).toBeGreaterThan(0);
  const radius = await getButtonRadius();

  await q.button("Theme", { exact: true }).click();
  const theme = query(q.complementary("Theme"));
  await query(q.radiogroup("Radius")).radio("Round").click();
  // The open panel narrows the page, which hides the button in the frame.
  await theme.button("Close theme").click();
  await expect(button).toBeVisible();
  await expect.poll(getButtonRadius).toBeGreaterThan(radius);
});

// On a wider viewport, the fold only moves the cards: the free space keeps the
// content centered on the shell at the same width, so the preview pages never
// resize. At this width, the cards grow when the sidebar folds.
const growingFoldViewport = { width: 1280, height: 900 };

test("site navigation folds without resizing offscreen preview pages", async ({
  page,
  q,
}) => {
  await page.setViewportSize(growingFoldViewport);
  await gotoAndSettle(page, recipePath);
  // Chrome loads lazy frames this close to the viewport, but the card stays
  // offscreen.
  const iframe = page.locator('iframe[title="Dashboard"]');
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  await expect(iframe).not.toBeInViewport();
  const resizeCount = await countFrameResizes(frame);

  const toggle = q.button("Toggle navigation");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // The navigation panel hides when the sidebar fold ends.
  await expect(q.navigation("Site")).not.toBeVisible();
  // The offscreen preview page keeps its width, so it does not lay out again on
  // each step of the fold.
  await expect(resizeCount).toHaveText("0");

  await iframe.scrollIntoViewIfNeeded();
  // The preview page fills the card again.
  const getUnfilledWidth = () => getUnfilledFrameWidth(iframe);
  await expect.poll(getUnfilledWidth).toBe(0);
  await expect(resizeCount).toHaveText("1");
  // The card measures its wider stage again, so its resize handle allows the
  // full width that the visible card already reported during the fold.
  const getHandle = (title: string) =>
    query(q.region(title, { exact: true })).separator("Resize preview");
  const fullWidth = await getHandle("App Shell").getAttribute("aria-valuemax");
  await expect(getHandle("Dashboard")).toHaveAttribute(
    "aria-valuemax",
    fullWidth ?? "",
  );
});

test("site navigation folds without resizing visible preview pages on each step", async ({
  page,
  q,
}) => {
  await page.setViewportSize(growingFoldViewport);
  await gotoAndSettle(page, recipePath);
  const iframe = page.locator('iframe[title="App Shell"]');
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  const resizeCount = await countFrameResizes(frame);
  const getUnfilledWidth = () => getUnfilledFrameWidth(iframe);
  await expect.poll(getUnfilledWidth).toBe(0);

  const toggle = q.button("Toggle navigation");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // The navigation panel hides when the sidebar fold ends.
  await expect(q.navigation("Site")).not.toBeVisible();
  // The preview page keeps its width during the fold, and then fills the wider
  // card with one layout.
  await expect.poll(getUnfilledWidth).toBe(0);
  await expect(resizeCount).toHaveText("1");
});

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

// The preview page keeps its width while the Theme panel folds, and then takes
// the width of the wider card in one step. The app shell in the page shows its
// sidebar at that width, which must not animate after the site fold ended.
test("preview pages take their new width without transitions after a site fold", async ({
  page,
  q,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  await gotoAndSettle(page, recipePath);
  const iframe = page.locator('iframe[title="App Shell"]');
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  const getUnfilledWidth = () => getUnfilledFrameWidth(iframe);
  const sidebar = query(frame).navigation("Guides", { includeHidden: true });
  await expect(sidebar).toBeVisible();

  // The open panel narrows the card, which hides the sidebar in the page.
  await q.button("Theme", { exact: true }).click();
  await expect(q.complementary("Theme").locator("..")).toHaveCSS(
    "width",
    "320px",
  );
  await expect.poll(getUnfilledWidth).toBe(0);
  await expect(sidebar).toBeHidden();
  const expectWidths = await recordFrameWidths(frame, sidebar.locator(".."));
  await expectWidths("0");

  await query(q.complementary("Theme")).button("Close theme").click();
  await expect(sidebar).toBeVisible();
  await expect(sidebar.locator("..")).toHaveCSS("width", "256px");
  await expectWidths("0 256");
});

// A preview page away from the screen during a site fold keeps its width until
// it comes near the screen again. The app shell in the page must not animate
// its sidebar then either.
test("preview pages away from the screen take their new width without transitions", async ({
  page,
  q,
}) => {
  await page.setViewportSize({ width: 1512, height: 900 });
  await gotoAndSettle(page, recipePath);
  const iframe = page.locator('iframe[title="App Shell"]');
  await iframe.scrollIntoViewIfNeeded();
  const frame = iframe.contentFrame();
  await expect(frame.locator("html")).toHaveAttribute(
    "data-preview-hydrated",
    "",
  );
  const getUnfilledWidth = () => getUnfilledFrameWidth(iframe);
  const sidebar = query(frame).navigation("Guides", { includeHidden: true });
  await expect(sidebar).toBeVisible();

  // The open panel narrows the card, which hides the sidebar in the page.
  const theme = q.complementary("Theme");
  await q.button("Theme", { exact: true }).click();
  await expect(theme.locator("..")).toHaveCSS("width", "320px");
  await expect.poll(getUnfilledWidth).toBe(0);
  await expect(sidebar).toBeHidden();
  await page.locator('iframe[title="Dashboard"]').scrollIntoViewIfNeeded();
  await expect(iframe).not.toBeInViewport();
  const expectWidths = await recordFrameWidths(frame, sidebar.locator(".."));
  await expectWidths("0");

  await query(theme).button("Close theme").click();
  // The panel hides when the fold ends.
  await expect(theme).not.toBeVisible();
  // A frame tries to take its new size two animation frames after the last step
  // of the fold, which must happen while it is away from the screen.
  await flushFrames(page);
  // The frame is farther from the screen than the margin in which it follows
  // its card, and keeps its width there.
  const box = await iframe.boundingBox();
  const bottom = (box?.y ?? 0) + (box?.height ?? 0);
  expect(bottom).toBeLessThan(-Number.parseFloat(PREVIEW_FRAME_MARGIN));
  expect(await getUnfilledWidth()).toBeGreaterThan(0);

  await iframe.scrollIntoViewIfNeeded();
  await expect(sidebar.locator("..")).toHaveCSS("width", "256px");
  await expectWidths("0 256");
});

/**
 * Lists the height of a tile and the width of the preview page in its frame,
 * once for each change that a frame renders, as `height@width` entries in an
 * attribute of the root element of the docs page.
 */
async function recordTileHeights(tile: Locator, iframe: Locator) {
  await tile.evaluate(
    (tile, iframe) => {
      if (!(iframe instanceof HTMLIFrameElement)) {
        throw new Error("Missing frame");
      }
      const entries: string[] = [];
      const record = () => {
        const height = Math.round(tile.getBoundingClientRect().height);
        const entry = `${height}@${iframe.contentWindow?.innerWidth}`;
        if (entries.at(-1) !== entry) {
          entries.push(entry);
          document.documentElement.dataset.recordedTileHeights =
            entries.join(" ");
        }
        requestAnimationFrame(record);
      };
      record();
    },
    await iframe.elementHandle(),
  );
  const root = tile.page().locator("html");
  return async () => {
    const text = await root.getAttribute("data-recorded-tile-heights");
    return (text ?? "").split(" ").map((entry) => {
      const [height, width] = entry.split("@").map(Number);
      return { height, width };
    });
  };
}

// A gallery tile follows its width through its aspect ratio, so the tile gets
// shorter while a site sidebar opens. The preview page keeps its size from the
// toggle, and the tile reaches its new height with the fold, not when the page
// takes its new size.
const tileFolds = [
  {
    name: "site navigation",
    getToggle: (q: Query) => q.button("Toggle navigation"),
    getSidebar: (q: Query) => q.navigation("Site").locator(".."),
    width: "256px",
  },
  {
    name: "theme panel",
    getToggle: (q: Query) => q.button("Theme", { exact: true }),
    getSidebar: (q: Query) => q.complementary("Theme").locator(".."),
    width: "320px",
  },
];

// A fold that a key press starts can wait a few frames before its first step,
// and the frames must stay held through them.
const tileFoldInputs = [
  { name: "", open: (toggle: Locator) => toggle.click() },
  {
    name: " from the keyboard",
    open: (toggle: Locator) => toggle.press("Enter"),
  },
];

for (const fold of tileFolds) {
  for (const input of tileFoldInputs) {
    test(`${fold.name} folds${input.name} without resizing preview pages in tiles that change height`, async ({
      page,
      q,
    }) => {
      await page.setViewportSize({ width: 1512, height: 900 });
      await gotoAndSettle(page, "/react/recipes/navigation/");
      const iframe = page.locator('iframe[title="Top Bar"]');
      await iframe.scrollIntoViewIfNeeded();
      const frame = iframe.contentFrame();
      await expect(frame.locator("html")).toHaveAttribute(
        "data-preview-hydrated",
        "",
      );
      const getUnfilledWidth = () => getUnfilledFrameWidth(iframe);
      // The closed site navigation makes the tile wider and taller.
      const toggle = q.button("Toggle navigation");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      // The navigation panel hides when the sidebar fold ends.
      await expect(q.navigation("Site")).not.toBeVisible();
      await expect.poll(getUnfilledWidth).toBe(0);
      const tile = q.region("Top Bar", { exact: true });
      const readTileHeights = await recordTileHeights(tile, iframe);
      const resizeCount = await countFrameResizes(frame);

      await input.open(fold.getToggle(q));
      await expect(fold.getSidebar(q)).toHaveCSS("width", fold.width);
      await expect.poll(getUnfilledWidth).toBe(0);
      // The recording reads the page width on the next frame of the docs page.
      const getResized = async () => {
        const entries = await readTileHeights();
        const first = entries[0];
        const resized = entries.findIndex(
          (entry) => entry.width !== first?.width,
        );
        return { entries, first, resized };
      };
      await expect
        .poll(async () => (await getResized()).resized)
        .toBeGreaterThan(0);
      const { entries, first, resized } = await getResized();
      const before = entries[resized - 1];
      const after = entries[resized];
      // The fold must make the tile shorter, or the test checks nothing.
      expect(before?.height).toBeLessThan(first?.height ?? 0);
      expect(after?.height).toBe(before?.height);
      // The page fires its resize event in the frame after it takes its new
      // size, and the count must not grow after that.
      await flushFrames(page);
      // The tile keeps its height after the page takes its new size.
      const heights = (await getResized()).entries
        .slice(resized - 1)
        .map((entry) => entry.height);
      expect(heights).toEqual(heights.map(() => before?.height));
      // The frame keeps its size from the start of the fold, so the page
      // resizes only once, at its new size.
      await expect(resizeCount).toHaveText("1");
    });
  }
}
