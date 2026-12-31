import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Returns how far the text of the title of the intro starts after the text of a
// heading in the body.
async function getTitleOffset(page: Page) {
  const getTextLeft = (heading: Locator) =>
    heading.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().left;
    });
  const title = await getTextLeft(page.getByRole("heading", { level: 1 }));
  const body = await getTextLeft(
    page.getByRole("heading", { name: "Orientation", level: 2 }),
  );
  return title - body;
}

for (const width of [390, 900, 1440]) {
  test(`lines up the title of the intro with the body at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/components/separator/");
    expect(await getTitleOffset(page)).toBe(0);
  });
}

for (const width of [390, 1440]) {
  test(`has the same space above and below the text of the intro at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/table/");
    const main = page.locator("main");
    const introBox = await main.locator(".ui-shell-main-intro").boundingBox();
    const trailBox = await main
      .getByRole("navigation", { name: "Breadcrumb" })
      .boundingBox();
    const descriptionBox = await main
      .locator(".ui-shell-main-intro .ui-heading-description")
      .boundingBox();
    const galleryBox = await main
      .locator(".preview-grid")
      .first()
      .boundingBox();
    if (!introBox || !trailBox) throw new Error("The intro has no trail");
    if (!descriptionBox) throw new Error("The intro has no description");
    if (!galleryBox) throw new Error("The page has no gallery");
    const spaceAbove = trailBox.y - introBox.y;
    const spaceBelow =
      galleryBox.y - (descriptionBox.y + descriptionBox.height);
    expect(spaceBelow).toBeCloseTo(spaceAbove);
  });
}

// Returns whether the link has another color than the text around it, and the
// place of its lines.
function getLinkLook(link: Locator) {
  return link.evaluate((element) => {
    const text = element.parentElement;
    if (!text) throw new Error("The link has no text around it");
    const lines = [...element.getClientRects()];
    return {
      colored: getComputedStyle(element).color !== getComputedStyle(text).color,
      lines: lines.map(({ x, y, width }) => ({ x, y, width })),
    };
  });
}

test("colors the link of a description only on hover and focus", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/separator/");
  const link = page.getByRole("link", { name: "WAI-ARIA Separator Role" });
  const { colored, lines } = await getLinkLook(link);
  expect(colored).toBe(false);
  await link.hover();
  // The text around the link must not move.
  expect(await getLinkLook(link)).toEqual({ colored: true, lines });
  await page.mouse.move(0, 0);
  expect(await getLinkLook(link)).toEqual({ colored: false, lines });
  // The trail has the only link before it in the intro.
  await page
    .locator("main")
    .getByRole("link", { name: "Home", exact: true })
    .focus();
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  expect(await getLinkLook(link)).toEqual({ colored: true, lines });
});
