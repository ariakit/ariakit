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
import { getRecipePrompt } from "#app/lib/example-prompt.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  getPopover,
  getPromptButton,
  getRecipes,
  getTileLinks,
  openPopover,
} from "./component-recipes.e2e-helper.ts";
import { isUncovered } from "./contents.e2e-helper.ts";
import {
  getCommand,
  routeAccess,
  routeNames,
} from "./preview-card-panel.e2e-helper.ts";

const recipePages = [
  "button",
  "checkbox",
  "combobox",
  "dialog",
  "radio",
  "tab",
  "tooltip",
];

// The popover shows the command in Code Block.
test.skip(...withoutPlus);

// Most of these tests are about what a person with Ariakit Plus sees.
test.beforeEach(({ page }) => routeAccess(page, "plus"));

function readClipboard(page: Page) {
  return page.evaluate(() => navigator.clipboard.readText());
}

test("the page of a component shows examples of several recipes", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  await expect(
    recipes.getByRole("heading", { name: "Checkbox recipes", level: 2 }),
  ).toBeVisible();
  const links = getTileLinks(recipes);
  await expect(links.first()).toHaveAttribute(
    "href",
    "/react/recipes/checkbox/#floating-check",
  );
  await expect(links.filter({ hasText: "Row Selection" })).toHaveAttribute(
    "href",
    "/react/recipes/table/#row-selection",
  );
  await expect(
    recipes.getByRole("link", { name: "All recipes" }),
  ).toHaveAttribute("href", "/react/recipes/checkbox/");
});

test("each example of a component page leads to its place on a recipe page", async ({
  request,
}) => {
  const read = async (path: string) => {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    return response.text();
  };
  const pages = await Promise.all(
    recipePages.map((id) => read(`/react/components/${id}/`)),
  );
  const targets = new Map<string, Set<string>>();
  for (const [index, html] of pages.entries()) {
    const [, section = ""] = html.split('id="recipes"');
    const links = [
      ...section.matchAll(/href="(\/react\/recipes\/[^"#]+)#([^"]+)"/g),
    ];
    expect(links.length, recipePages[index]).toBeGreaterThan(2);
    for (const [, path = "", id = ""] of links) {
      targets.set(path, (targets.get(path) ?? new Set()).add(id));
    }
  }
  await Promise.all(
    Array.from(targets, async ([path, ids]) => {
      const html = await read(path);
      for (const id of ids) {
        expect(html, `${path}#${id}`).toContain(` id="${id}"`);
      }
    }),
  );
});

test("the table of contents has the title of the section", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/components/combobox/");
  const recipes = await getRecipes(page);
  const title = "Combobox recipes";
  await expect(recipes.getByRole("heading", { level: 2 })).toHaveText(title);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(toc.locator('a[href$="#recipes"]')).toHaveText(title);
});

test("the page of a component without a recipe has no section for it", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Separator");
  await expect(page.locator("#recipes")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "All recipes" })).toHaveCount(0);
});

test("the preview of a tile loads once it shows, and moves nothing", async ({
  page,
}) => {
  // The section starts below this window.
  await page.setViewportSize({ width: 1440, height: 400 });
  await gotoAndSettle(page, "/react/components/dialog/");
  const recipes = page.locator("#recipes");
  const frames = recipes.locator("iframe");
  const nextHeading = page.getByRole("heading", { name: "When to use it" });
  const getTop = () =>
    nextHeading.evaluate(
      (element) => element.getBoundingClientRect().top + window.scrollY,
    );
  const top = await getTop();
  await expect(recipes).not.toBeInViewport();
  await expect(frames).toHaveCount(0);

  await getRecipes(page);
  await recipes.getByRole("list").scrollIntoViewIfNeeded();
  const first = frames.first();
  await expect(first).toHaveAttribute(
    "src",
    /\/previews\/dialog\/side-sheet\/$/,
  );
  await expect(first).toHaveCSS("opacity", "1", { timeout: 15_000 });
  // The row shows less than four of its six tiles.
  await expect(frames).toHaveCount(4);
  expect(await getTop()).toBe(top);

  // A press moves the row by one tile.
  await recipes.getByRole("button", { name: "Scroll forward" }).click();
  await expect(frames).toHaveCount(5);
});

test("a tile stops loading when its preview page fails", async ({ page }) => {
  // The page of an error doesn't report its load, as a preview page does.
  await page.route("**/react/previews/dialog/side-sheet/", (route) =>
    route.fulfill({ status: 500, contentType: "text/html", body: "Error" }),
  );
  await gotoAndSettle(page, "/react/components/dialog/");
  const recipes = await getRecipes(page);
  const preview = recipes.locator("iframe").first();
  await expect(preview).toHaveAttribute("src", /\/side-sheet\/$/);
  await expect(preview).toHaveCSS("opacity", "1", { timeout: 15_000 });
  await expect(getTileLinks(recipes).first()).toBeVisible();
});

test("the tiles go over the table of contents and fill the window", async ({
  page,
}) => {
  const getBox = async () => {
    const box = await page
      .locator("#recipes [data-crosshair-box]")
      .boundingBox();
    expect(box).not.toBeNull();
    const width = page.viewportSize()?.width ?? 0;
    const { x = 0, width: boxWidth = 0 } = box ?? {};
    return { start: x, end: width - x - boxWidth };
  };
  const getOverflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  // The section is right below the example of the page.
  const example = page
    .locator(":has(+ #recipes)")
    .locator("[data-crosshair-box]");

  await page.setViewportSize({ width: 1728, height: 1000 });
  await gotoAndSettle(page, "/react/components/combobox/");
  // Five tiles fill the room from the site navigation to the end of this
  // window, so they also take the part of it before the text.
  await expect.poll(getBox).toEqual({ start: 332, end: 28 });
  await page.setViewportSize({ width: 2200, height: 1000 });
  // They don't fill the room in this one, so they start with the example.
  const exampleBox = await example.first().boundingBox();
  await expect.poll(getBox).toMatchObject({ start: exampleBox?.x });
  for (const width of [1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(getOverflow, `${width}px`).toBe(0);
  }
  // On a phone, a part of the next tile shows too.
  const list = page.locator("#recipes").getByRole("list");
  await list.scrollIntoViewIfNeeded();
  const nextTile = list.getByRole("listitem").nth(1);
  await expect(nextTile).toBeInViewport({ ratio: 0.1 });
});

test("the tiles make way for a row of the contents with the focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/components/checkbox/");
  const toc = page.getByRole("navigation", { name: "On this page" });
  const row = toc.getByRole("link", { name: "Checked state" });
  // The list stays in place as the tiles go over it.
  await page
    .locator("[data-recipes-tiles]")
    .evaluate((element) =>
      window.scrollBy(0, element.getBoundingClientRect().top - 60),
    );
  await expect.poll(() => isUncovered(row)).toBe(false);
  await toc.getByRole("link", { name: "When to use it" }).focus();
  await page.keyboard.press("Tab");
  await expect(row).toBeFocused();
  await expect.poll(() => isUncovered(row)).toBe(true);
  // The tiles come back once the focus leaves the list.
  await row.evaluate((element: HTMLElement) => element.blur());
  await expect.poll(() => isUncovered(row)).toBe(false);
});

test("the pointer can go from the contents to the button at the end of the tiles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await toc.getByRole("link", { name: "Checkbox recipes" }).click();
  const next = recipes.getByRole("button", { name: "Scroll forward" });
  await expect(next).toBeInViewport({ ratio: 1 });
  // The pointer is still over the contents. If the tiles made way for it, as
  // the gallery does, the button would be gone after this time.
  await page.waitForTimeout(500);
  expect(await isUncovered(next)).toBe(true);
});

test("the pointer reaches the whole height of the buttons above the tiles", async ({
  page,
}) => {
  // The tiles only have a fade above them in a window with room for the table
  // of contents.
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  const targets = [
    getPromptButton(recipes),
    recipes.getByRole("link", { name: "All recipes" }),
  ];
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    const { width = 0, height = 0 } = box ?? {};
    // A trial waits until the button itself gets the pointer at this place.
    await target.click({
      trial: true,
      position: { x: width / 2, y: height - 0.5 },
      // Otherwise, a covered button would only fail with the whole test.
      timeout: 5_000,
    });
  }
});

test("Copy prompt copies a prompt for all examples of the recipe", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  const popover = await openPopover(recipes);
  await expect(popover.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect(recipes.getByRole("status")).toHaveText("Prompt copied");
  // The result shows only in the popover.
  await expect(getPromptButton(recipes)).toBeVisible();
  const prompt = getRecipePrompt({
    title: "Checkbox",
    name: "checkbox",
    site: page.url(),
  });
  expect(await readClipboard(page)).toBe(prompt);
  await expect(getCommand(popover)).toHaveText(
    "npx ariakit@latest add checkbox",
  );
  await expect(
    popover.getByRole("link", { name: "Set up the server" }),
  ).toHaveAttribute("href", /#mcp-server$/);
  // Nothing of the icon that flew between the buttons is left.
  await expect(page.locator("[style*='offset-path']")).toHaveCount(0);

  await page.evaluate(() => navigator.clipboard.writeText("Before"));
  await popover.getByRole("button", { name: "Copy prompt" }).click();
  await expect(popover.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await readClipboard(page)).toBe(prompt);
});

for (const access of ["signedOut", "none"] as const) {
  test(`the popover offers Ariakit Plus in place of the prompt: ${access}`, async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await routeAccess(page, access);
    await gotoAndSettle(page, "/react/components/checkbox/");
    const recipes = await getRecipes(page);
    await page.evaluate(() => navigator.clipboard.writeText("Before"));
    const popover = await openPopover(recipes);
    await expect(
      popover.getByRole("link", { name: "Get Ariakit Plus" }),
    ).toHaveAttribute("href", "/plus/checkout/");
    const signIn = popover.getByRole("link", { name: "Sign in" });
    if (access === "signedOut") {
      await expect(signIn).toHaveAttribute(
        "href",
        "/sign-in/?next=%2Freact%2Fcomponents%2Fcheckbox%2F%23recipes",
      );
    } else {
      await expect(signIn).toHaveCount(0);
    }
    await expect(
      popover.getByRole("button", { name: "Copy prompt" }),
    ).toHaveCount(0);
    // The command is free.
    await expect(getCommand(popover)).toBeVisible();
    expect(await readClipboard(page)).toBe("Before");
  });
}

test("the popover says when the examples come with the next release", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await routeNames(page, { dialog: "add" });
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  await page.evaluate(() => navigator.clipboard.writeText("Before"));
  const popover = await openPopover(recipes);
  await expect(popover).toContainText("with the next release");
  await expect(getCommand(popover)).toHaveCount(0);
  expect(await readClipboard(page)).toBe("Before");
});

test("the button shows the result when the popover can't load", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  let failing = true;
  await page.route("**/component-recipe-popover.react.*", (route) =>
    failing ? route.abort() : route.fallback(),
  );
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  const button = getPromptButton(recipes);
  await button.click();
  await expect(recipes.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await readClipboard(page)).toMatch(/^Use an Ariakit Checkbox example/);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  // The next press tries again.
  failing = false;
  await expect(button).toBeVisible();
  await openPopover(recipes);
});

test("a press doesn't open the popover after the person took it back", async ({
  page,
}) => {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/component-recipe-popover.react.*", async (route) => {
    await released;
    return route.fallback();
  });
  await gotoAndSettle(page, "/react/components/checkbox/");
  const recipes = await getRecipes(page);
  const button = getPromptButton(recipes);
  await button.click();
  await button.click();
  const answer = page.waitForResponse("**/api/cli/v1/names");
  release();
  await answer;
  // The popover would open after the answer, which no state reports.
  await flushFrames(page);
  await expect(getPopover(page)).toHaveCount(0);
  await openPopover(recipes);
});
