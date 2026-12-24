/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

const recipePath = "/react/recipes/dialog/";

function getBox(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => {
    const { left, right, top, bottom, width, height } =
      element.getBoundingClientRect();
    return { left, right, top, bottom, width, height };
  });
}

test("side rulers sit at the edges of the page without sidebars", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await gotoAndSettle(page, recipePath);
  // The table of contents has no room at this width.
  expect(await getBox(page, '[data-app-ruler="end"]')).toMatchObject({
    left: 1084,
    right: 1100,
  });
  const navigation = await getBox(page, "#app-navigation");
  expect((await getBox(page, '[data-app-ruler="start"]')).left).toBe(
    navigation.right,
  );
  expect((await getBox(page, '[data-app-ruler-part="start"]')).height).not.toBe(
    0,
  );
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Site" })).toBeHidden();
  await expect
    .poll(async () => (await getBox(page, '[data-app-ruler="start"]')).left)
    .toBe(0);
  // The ruler has no active part without the navigation.
  await expect
    .poll(
      async () => (await getBox(page, '[data-app-ruler-part="start"]')).height,
    )
    .toBe(0);
  const { left, right } = await getBox(page, '[data-app-ruler="top"]');
  expect([left, right]).toEqual([0, 1100]);
});

test("a phone shows only the top ruler", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoAndSettle(page, recipePath);
  expect(await getBox(page, '[data-app-ruler="top"]')).toMatchObject({
    left: 0,
    right: 390,
    height: 16,
  });
  for (const side of ["start", "end"]) {
    const { width } = await getBox(page, `[data-app-ruler="${side}"]`);
    expect(width).toBe(0);
  }
  const gallery = await getBox(page, ".preview-grid");
  expect([gallery.left, gallery.right]).toEqual([0, 390]);
});

test("links to sections stop below the top ruler", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  const { bottom } = await getBox(page, '[data-app-ruler="top"]');
  await toc.getByRole("link", { name: "Side Sheet" }).click();
  // The top line of the tile takes the place of the line of the ruler.
  await expect
    .poll(async () => (await getBox(page, "#side-sheet")).top)
    .toBeCloseTo(bottom, 0);
  await toc.getByRole("link", { name: "Overview" }).click();
  await expect
    .poll(async () => (await getBox(page, "#overview")).top)
    .toBeGreaterThan(bottom);
});

test("the contents start in line with the content below the hero", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  // A gallery, and a page of text with a line under its hero.
  for (const path of [recipePath, "/tailwind/styles/ak-layer/"]) {
    await gotoAndSettle(page, path);
    const header = await getBox(page, ".ui-shell-header:has(+ *)");
    const stripes = await getBox(page, "[data-app-toc-stripes]");
    const toc = await getBox(page, "#app-toc");
    const intro = await getBox(page, ".ui-shell-main-intro");
    expect(stripes.top).toBe(header.bottom);
    expect(toc.top).toBeCloseTo(stripes.bottom, 0);
    expect(toc.top).toBeGreaterThan(intro.bottom);
    expect(toc.left).toBe((await getBox(page, '[data-app-ruler="end"]')).right);
  }
  // The panel sticks right below the header.
  await page.evaluate(() => window.scrollTo(0, 1000));
  const header = await getBox(page, ".ui-shell-header:has(+ *)");
  await expect
    .poll(async () => (await getBox(page, "#app-toc")).top)
    .toBeCloseTo(header.bottom - 1, 0);
});

// Records the places of the active page part on each frame.
async function recordPagePart(page: Page) {
  await page.evaluate(() => {
    const places = document.createElement("output");
    places.id = "part-places";
    places.hidden = true;
    // The client router replaces the body, not the root.
    document.documentElement.append(places);
    const tops = new Set<number>();
    const record = () => {
      const part = document.querySelector('[data-app-ruler-part="start"]');
      if (part) {
        tops.add(Math.round(part.getBoundingClientRect().top));
      }
      places.value = [...tops].join(" ");
      requestAnimationFrame(record);
    };
    record();
  });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the active page part ${reducedMotion === "reduce" ? "jumps" : "glides"} to the next page with the motion preference ${reducedMotion}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.emulateMedia({ reducedMotion });
    await gotoAndSettle(page, recipePath);
    // A slower glide shows places on its way on a busy runner too.
    const session = await page.context().newCDPSession(page);
    await session.send("Animation.enable");
    await session.send("Animation.setPlaybackRate", { playbackRate: 0.2 });
    await recordPagePart(page);
    const navigation = page.getByRole("navigation", { name: "Site" });
    const from = await getBox(page, "#app-navigation [aria-current]");
    await navigation.getByRole("link", { name: "Checkbox" }).click();
    await expect(
      page.getByRole("heading", { name: "Checkbox", level: 1 }),
    ).toBeVisible({ timeout: 0 });
    await expect
      .poll(
        async () => (await getBox(page, "#app-navigation [aria-current]")).top,
      )
      .toBeLessThan(from.top);
    const to = await getBox(page, "#app-navigation [aria-current]");
    const getPlacesBetween = () =>
      page.locator("#part-places").evaluate(
        (element, { from, to }) =>
          (element.textContent ?? "")
            .split(" ")
            .map(Number)
            .filter((top) => top > to + 2 && top < from - 2),
        { from: from.top, to: to.top },
      );
    // The part is at its link for a moment before the glide starts, so its
    // place alone doesn't show that the glide ended.
    if (reducedMotion === "no-preference") {
      await expect.poll(getPlacesBetween).not.toEqual([]);
    }
    await expect
      .poll(
        async () => (await getBox(page, '[data-app-ruler-part="start"]')).top,
      )
      .toBeCloseTo(to.top, 0);
    if (reducedMotion === "reduce") {
      // A glide would start in the frame after the page changes, and wait at
      // the old place for two frames before it moves.
      await flushFrames(page, 10);
      expect(await getPlacesBetween()).toEqual([]);
    }
  });
}

test("a scroll ends the glide of the active page part", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, recipePath);
  // The glide takes 20 seconds, longer than the assertions wait.
  const session = await page.context().newCDPSession(page);
  await session.send("Animation.enable");
  await session.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  const from = await getBox(page, "#app-navigation [aria-current]");
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: "Checkbox" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Checkbox", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  const getPartTop = async () =>
    (await getBox(page, '[data-app-ruler-part="start"]')).top;
  const getLinkTop = async () =>
    (await getBox(page, "#app-navigation [aria-current]")).top;
  await expect.poll(getLinkTop).toBeLessThan(from.top);
  const to = await getLinkTop();
  // The part is on its way.
  await expect.poll(getPartTop).toBeLessThan(from.top);
  expect(await getPartTop()).toBeGreaterThan(to + 2);
  await page.evaluate(() => window.scrollBy(0, 40));
  await expect.poll(getPartTop).toBeCloseTo(to, 0);
});

test("the top ruler shows the current Plus link without a bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  // The page of the account leaves for the sign-in page without a session, so
  // the home page takes the state of its link.
  await gotoAndSettle(page, "/");
  const link = page.getByRole("link", { name: "Plus", exact: true });
  const getSurface = () =>
    link.evaluate((element) => getComputedStyle(element).backgroundColor);
  const surface = await getSurface();
  await link.evaluate((element) =>
    element.setAttribute("aria-current", "page"),
  );
  await expect.poll(getSurface).not.toBe(surface);
  const part = '[data-app-ruler-part="top"]';
  const { left, right } = await getBox(page, "#app-plus-link");
  await expect
    .poll(() => getBox(page, part))
    .toMatchObject({ left, right, height: 16 });
  await expect(link.locator(".ui-bar")).toHaveCount(0);
});

test("a row of the contents shows its whole text only when it cuts it off", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(toc.locator("astro-island")).not.toHaveAttribute("ssr");
  const cutOff = toc.getByText("Settings with Section Navigation");
  await cutOff.hover();
  await expect(cutOff).toHaveAttribute(
    "title",
    "Settings with Section Navigation",
  );
  const short = toc.getByText("Side Sheet");
  await short.hover();
  await expect(short).toHaveAttribute("title", "");
});

test("active parts take a system color in forced colors", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  await page.emulateMedia({ forcedColors: "active" });
  const highlight = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "forced-color-adjust: none; background-color: Highlight";
    document.body.append(probe);
    const { backgroundColor } = getComputedStyle(probe);
    probe.remove();
    return backgroundColor;
  });
  for (const selector of [
    '[data-app-ruler-part="top"]',
    '[data-app-ruler-part="start"]',
    "[data-app-ruler-fill]",
  ]) {
    await expect(page.locator(selector)).toHaveCSS(
      "background-color",
      highlight,
    );
  }
});
