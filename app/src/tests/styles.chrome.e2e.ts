/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

test("the main navigation lists Styles after Components", async ({ page }) => {
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  const main = page.getByRole("navigation", { name: "Main", exact: true });
  const labels = await main.getByRole("link").allTextContents();
  expect(labels.map((label) => label.trim())).toEqual([
    "Components",
    "Styles",
    "Recipes",
  ]);
  // The section has no page of its own, so it links to its first guide.
  await expect(
    main.getByRole("link", { name: "Styles", exact: true }),
  ).toHaveAttribute("href", "/tailwind/styles/getting-started/");
  await expect(
    main.getByRole("link", { name: "Styles", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("the site navigation shows the Styles groups without disclosures", async ({
  page,
}) => {
  await gotoAndSettle(page, "/tailwind/styles/getting-started/");
  const navigation = page.getByRole("navigation", {
    name: "Site",
    exact: true,
  });
  await expect(navigation.getByRole("button")).toHaveCount(0);
  const guides = navigation.getByRole("group", { name: "Guides", exact: true });
  const utilities = navigation.getByRole("group", {
    name: "Utilities",
    exact: true,
  });
  await expect(
    guides.getByRole("link", { name: "Getting started", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    utilities.getByRole("link", { name: "ak-layer", exact: true }),
  ).toBeVisible();
  const sidebar = await page
    .getByRole("navigation", { name: "Site", exact: true })
    .boundingBox();
  const link = await utilities
    .getByRole("link", { name: "ak-layer", exact: true })
    .boundingBox();
  expect(sidebar).not.toBeNull();
  expect(link).not.toBeNull();
  if (!sidebar || !link) return;
  // The links span the sidebar, so the space on each side of a link is the
  // padding of the sidebar body.
  const startSpace = link.x - sidebar.x;
  const endSpace = sidebar.x + sidebar.width - (link.x + link.width);
  expect(endSpace).toBeCloseTo(startSpace, -1);
  await utilities.getByRole("link", { name: "ak-layer", exact: true }).click();
  await expect(page).toHaveURL(/\/tailwind\/styles\/ak-layer\/$/);
  await expect(
    utilities.getByRole("link", { name: "ak-layer", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    guides.getByRole("link", { name: "Getting started", exact: true }),
  ).not.toHaveAttribute("aria-current");
});

test("the phone menu shows the Styles groups without disclosures", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "Menu", exact: true });
  // The only button in the menu closes it.
  await expect(menu.getByRole("button")).toHaveCount(1);
  await expect(
    menu.getByRole("button", { name: "Close menu", exact: true }),
  ).toBeVisible();
  await expect(
    menu
      .getByRole("group", { name: "Guides", exact: true })
      .getByRole("link", { name: "Getting started", exact: true }),
  ).toBeInViewport();
  await expect(
    menu
      .getByRole("group", { name: "Utilities", exact: true })
      .getByRole("link", { name: "ak-layer", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("an html preview fence renders its markup with its code", async ({
  page,
}) => {
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  const card = page.locator("[data-example-card]").first();
  const stage = card.locator("[data-example-stage]");
  const live = stage.getByText("Border from ak-layer", { exact: true });
  await expect(live).toBeVisible();
  // Preflight gives every element a solid zero-width border, so only the width
  // shows that Tailwind generated the ak-frame-border class of the fence.
  await expect(live).toHaveCSS("border-top-width", "1px");
  // Tailwind scans the markup of the fence in a generated source, not the text
  // of the page. Only the fence names the ring utility of its second element,
  // and this file must not name it, because Tailwind scans this file too.
  const ring = stage.getByText("Ring from ak-layer", { exact: true });
  await expect(ring).not.toHaveCSS("box-shadow", "none");
  // The fence keeps its code, which renders as a code block in the card.
  await expect(card.locator("pre")).toContainText(
    '<div class="ak-layer ak-frame ak-frame-border">Border from ak-layer</div>',
  );
  await expect(
    card.getByRole("button", { name: "Copy code", exact: true }),
  ).toBeVisible();
});

test("an example card puts its code under the example, as wide as a fence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/tailwind/styles/ak-layer/");
  const card = page.locator("[data-example-card]").first();
  const cardBox = await card.boundingBox();
  const stage = await card.locator("[data-example-stage]").boundingBox();
  const code = await card.locator("pre").boundingBox();
  if (!cardBox || !stage || !code) {
    throw new Error("The card has no stage or code");
  }
  // The stage fills the width of the card, above the code.
  expect(stage.x).toBeCloseTo(cardBox.x, 0);
  expect(stage.width).toBeCloseTo(cardBox.width, 0);
  expect(stage.y + stage.height).toBeLessThanOrEqual(code.y);
  // The card goes in a popout, like a code fence, so its code lines up with the
  // code of a fence.
  const fence = page.locator("pre:not([data-example-card] pre)").first();
  const fenceBox = await fence.boundingBox();
  if (!fenceBox) throw new Error("The page has no code fence");
  expect(code.x).toBeCloseTo(fenceBox.x, 0);
  expect(code.width).toBeCloseTo(fenceBox.width, 0);
});

test("a wide table scrolls inside its own scroller with its column headers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoAndSettle(page, "/tailwind/styles/theming/");
  const table = page.getByRole("table").filter({
    has: page.getByRole("columnheader", {
      name: "Token family",
      exact: true,
    }),
  });
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveText([
    "Token family",
    "Purpose",
    "Defaults",
  ]);
  // The main body clips its overflow, so the table must scroll on its own.
  const scroller = table.locator("..");
  const [scrollWidth, clientWidth] = await scroller.evaluate((element) => [
    element.scrollWidth,
    element.clientWidth,
  ]);
  expect(scrollWidth).toBeGreaterThan(clientWidth);
  await expect(scroller).toHaveCSS("overflow-x", "auto");
  // Docs tables are static, so the head row doesn't tint like a data row on
  // hover. The tint has no transition, and reading the computed style applies
  // the hover state, so no wait is needed.
  const header = table.getByRole("columnheader", {
    name: "Token family",
    exact: true,
  });
  const getBackground = () =>
    header.evaluate((element) => {
      const row = element.closest("tr");
      if (!row) throw new Error("The header has no row");
      return [element, row].map((item) => getComputedStyle(item).background);
    });
  const before = await getBackground();
  await header.hover();
  expect(await getBackground()).toEqual(before);
});

// A list row without a surface or a border has no corners, so the code blocks
// in the setup steps don't match their radius to the invisible corners of the
// row. Visual tests can miss a wrong radius, because the corners of a code
// block differ little from the page around them.
test("the code blocks in the setup steps have the corners of the setup prompt", async ({
  page,
}) => {
  await gotoAndSettle(page, "/tailwind/styles/getting-started/");
  const getBlock = (locator: Locator) =>
    locator.evaluate((element) => {
      const block = element.closest(".ui-code-block");
      if (!block) throw new Error("The code has no code block");
      return {
        inList: !!element.closest("li"),
        radius: getComputedStyle(block).borderBottomLeftRadius,
      };
    });
  const prompt = await getBlock(
    page.getByText("Prompt for your agent", { exact: true }),
  );
  expect(prompt.inList).toBe(false);
  expect(prompt.radius).not.toBe("0px");
  const steps = await page.getByRole("region", { name: / code$/ }).all();
  expect(steps.length).toBeGreaterThan(0);
  for (const step of steps) {
    expect(await getBlock(step)).toEqual({
      inList: true,
      radius: prompt.radius,
    });
  }
});

test("the setup prompt copies its text", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoAndSettle(page, "/tailwind/styles/getting-started/");
  const prompt = "Set up Ariakit Tailwind in this project.";
  const copy = page.getByRole("button", {
    name: "Copy Prompt for your agent",
    exact: true,
  });
  await expect(
    page.getByText("Prompt for your agent", { exact: true }),
  ).toBeVisible();
  // The code block hydrates when it scrolls into view, and Astro removes the
  // ssr attribute of its island then. The page shows no other sign that the
  // button can copy.
  await copy.scrollIntoViewIfNeeded();
  await expect(
    page.locator("astro-island:not([ssr])").filter({ hasText: prompt }),
  ).toHaveCount(1);
  await copy.click();
  await expect(
    page.getByRole("button", { name: "Copied", exact: true }),
  ).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.startsWith(`${prompt}\n`)).toBe(true);
  // The copied text keeps the indentation of the prompt source.
  expect(copied).toContain(
    '\n   @import "tailwindcss";\n   @import "@ariakit/tailwind";\n',
  );
});
