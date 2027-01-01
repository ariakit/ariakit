import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { gotoAndSettle, waitForIslands } from "#app/test-utils/preview.ts";

const path = "/react/recipes/app-shell/";

async function openSiteNavigation(page: Page, height: number) {
  await page.setViewportSize({ width: 1440, height });
  await gotoAndSettle(page, path);
  const navigation = page.getByRole("navigation", { name: "Site" });
  await waitForIslands(navigation);
  const getButton = (name: string) => navigation.getByRole("button", { name });
  const getLink = (name: string) =>
    navigation.getByRole("link", { name, exact: true });
  return {
    navigation,
    list: navigation.locator("[data-app-navigation-box]"),
    components: getButton("Components"),
    styles: getButton("Styles"),
    recipes: getButton("Recipes"),
    pricing: getLink("Pricing"),
    getLink,
  };
}

async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("A box is missing");
  return { top: box.y, bottom: box.y + box.height };
}

type SiteNavigation = Awaited<ReturnType<typeof openSiteNavigation>>;

/** Whether a link is in full between the rows above and below its section. */
async function isBetweenRows(link: Locator, above: Locator, below: Locator) {
  const box = await getBox(link);
  const start = await getBox(above);
  const end = await getBox(below);
  return box.top >= start.bottom && box.bottom <= end.top;
}

/** Whether the first page of the recipes is between the two stacks. */
function hasFirstRecipeInView(site: SiteNavigation) {
  return isBetweenRows(site.getLink("App Shell"), site.recipes, site.pricing);
}

/** Waits until no section opens or closes and the list does not scroll. */
function waitForRest(list: Locator) {
  return list.evaluate(async (element) => {
    let { scrollTop } = element;
    // A smooth scroll can start a few frames after the key.
    let framesLeft = 10;
    while (framesLeft > 0) {
      await new Promise(requestAnimationFrame);
      framesLeft--;
      const animations = element.getAnimations({ subtree: true });
      // The scroll area has animations that follow its scroll and never end.
      const moves = animations.some((item) => item instanceof CSSTransition);
      if (!moves && element.scrollTop === scrollTop) continue;
      scrollTop = element.scrollTop;
      framesLeft = 10;
    }
  });
}

test("site navigation keeps all sections and links in view while its pages scroll", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 800);
  const rows = [site.components, site.styles, site.recipes, site.pricing];
  await site.styles.click();
  await expect(site.getLink("ak-layer")).toBeVisible();
  // The start, the pages of each section, and the end.
  for (const top of [0, 300, 700, 5000]) {
    await site.list.evaluate((element, top) => element.scrollTo(0, top), top);
    let end = 0;
    for (const row of rows) {
      await expect(row).toBeInViewport({ ratio: 1 });
      const box = await getBox(row);
      // The rows of a stack touch, and none is over another one.
      expect(box.top).toBeGreaterThanOrEqual(end - 0.5);
      end = box.bottom;
    }
  }
  // Nothing paints over a button of the stack.
  await site.styles.click({ timeout: 2000 });
  await expect(site.styles).toHaveAttribute("aria-expanded", "false");
});

test("site navigation shows the pages of a section that opens out of view", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 800);
  // All pages of the first section are above the list.
  await site.list.evaluate((element) => element.scrollTo(0, 5000));
  await site.components.click();
  // The recipes, further down, have a page with this name too.
  const firstPage = site.getLink("Button").first();
  await expect
    .poll(() => isBetweenRows(firstPage, site.components, site.styles))
    .toBe(true);
  // The button of the last section sticks at the end once the ones before it
  // are open, and its pages are below the list.
  await site.recipes.click();
  await site.styles.click();
  await expect(site.recipes).toHaveAttribute("aria-expanded", "false");
  await site.list.evaluate((element) => element.scrollTo(0, 0));
  await site.recipes.click();
  await expect.poll(() => hasFirstRecipeInView(site)).toBe(true);
});

test("site navigation shows the pages of a section that opens right after another one", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 800);
  await site.recipes.click();
  await expect(site.recipes).toHaveAttribute("aria-expanded", "false");
  await waitForRest(site.list);
  // The first section still grows when the second one opens, and its pages move
  // the button of the second one to the end. A click would wait for the button
  // to be still, but a key does not.
  await site.styles.press("Enter");
  await site.recipes.press("Enter");
  await expect(site.recipes).toHaveAttribute("aria-expanded", "true");
  // The pages are in view for a moment before the first section pushes them
  // out.
  await waitForRest(site.list);
  expect(await hasFirstRecipeInView(site)).toBe(true);
});

test("site navigation keeps its place when a section above it closes", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 800);
  await site.styles.press("Enter");
  await waitForRest(site.list);
  // The focus scrolls to the page. A section that opens would do so too, but
  // the list corrects its place for a moment after that.
  await site.getLink("App Shell").focus();
  await waitForRest(site.list);
  expect(await hasFirstRecipeInView(site)).toBe(true);
  await site.styles.press("Enter");
  await expect(site.styles).toHaveAttribute("aria-expanded", "false");
  await waitForRest(site.list);
  expect(await hasFirstRecipeInView(site)).toBe(true);
});

test("site navigation shows the pages of a section when another one closes during the scroll", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 800);
  await site.recipes.press("Enter");
  await site.components.press("Enter");
  await site.styles.press("Enter");
  await waitForRest(site.list);
  await site.list.evaluate((element) => element.scrollTo(0, 0));
  await site.recipes.press("Enter");
  await page.waitForFunction(() => {
    const list = document.querySelector("[data-app-navigation-box]");
    return !!list && list.scrollTop > 50;
  });
  await site.components.press("Enter");
  await expect(site.components).toHaveAttribute("aria-expanded", "false");
  await waitForRest(site.list);
  expect(await hasFirstRecipeInView(site)).toBe(true);
});

test("site navigation moves the focus without a link behind a section", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 700);
  const last = site.getLink("Truncated Text");
  await last.focus();
  const line = await getBox(site.pricing);
  expect((await getBox(last)).bottom).toBeLessThanOrEqual(line.top);
  const first = site.getLink("App Shell");
  await first.focus();
  const button = await getBox(site.recipes);
  expect((await getBox(first)).top).toBeGreaterThanOrEqual(button.bottom);
  // The sections and the links are always in view, so their focus must not
  // scroll the pages.
  await site.list.evaluate((element) => element.scrollTo(0, 200));
  for (const row of [site.components, site.pricing, site.recipes]) {
    await row.focus();
    await expect(row).toBeFocused();
    expect(await site.list.evaluate((element) => element.scrollTop)).toBe(200);
  }
});

test("site navigation leaves room for the pages in a low window", async ({
  page,
}) => {
  const site = await openSiteNavigation(page, 480);
  await site.list.evaluate((element) => element.scrollTo(0, 600));
  await expect(site.recipes).toBeInViewport({ ratio: 1 });
  await expect(site.pricing).not.toBeInViewport();
  // The button of the section covers the ones of the sections before it.
  await site.recipes.click({ timeout: 2000 });
  await expect(site.recipes).toHaveAttribute("aria-expanded", "false");
});
