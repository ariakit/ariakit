import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { getBoundingBoxSquares } from "./bounding-box.e2e-helper.ts";

// Returns the box of the window of a tile and the extent of the squares of its
// bounding box.
async function getTileBoundingBox(page: Page, title: string) {
  const tiles = page.locator(".preview-grid > section");
  const titles = await tiles.evaluateAll((sections) =>
    sections.map((section) => {
      const heading = section.querySelector("[data-tile-bar] :is(h2, h3) a");
      return heading?.textContent ?? "";
    }),
  );
  const index = titles.indexOf(title);
  if (index === -1) throw new Error(`No tile ${title}`);
  const box = await tiles
    .nth(index)
    .locator("[data-preview-tile]")
    .evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { left, right };
    });
  const squares = await getBoundingBoxSquares(page, "[data-tile-bounding-box]");
  const tileSquares = squares[index];
  if (!tileSquares) throw new Error(`The tile ${title} has no bounding box`);
  return {
    ...box,
    squaresLeft: tileSquares.left,
    squaresRight: tileSquares.right,
  };
}

function getBox(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    return { left, right };
  });
}

// The brand token and the computed edge write the same color in different
// formats, so an element with the brand color resolves the token as the browser
// writes the edge.
function getEdges(tile: Locator) {
  return tile.evaluate((element) => {
    const probe = document.createElement("div");
    probe.style.color = "var(--color-brand)";
    document.body.append(probe);
    const brand = getComputedStyle(probe).color;
    probe.remove();
    const boundingBox = element.querySelector("[data-tile-bounding-box]");
    const ring = element.querySelector("[data-preview-ring]");
    if (!boundingBox || !ring) return null;
    const boxStyle = getComputedStyle(boundingBox);
    const ringStyle = getComputedStyle(ring);
    return {
      box: boxStyle.visibility,
      boxBrand: boxStyle.boxShadow.includes(brand),
      ring: ringStyle.display === "none" ? "hidden" : ringStyle.visibility,
    };
  });
}

test("centers the outer squares of the tiles on the lines of the rulers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const tileBox = await getTileBoundingBox(page, "Table");
  // The squares center on the lines between the rulers and the gallery, half a
  // square and half a line past the tile.
  const start = await getBox(page, '[data-app-ruler="start"]');
  const end = await getBox(page, '[data-app-ruler="end"]');
  expect(tileBox.left).toBe(start.right);
  expect(tileBox.right).toBe(end.left);
  expect(tileBox.squaresLeft).toBe(tileBox.left - 4);
  expect(tileBox.squaresRight).toBe(tileBox.right + 4);
  // The grid paints the squares over the marks of the rulers.
  await expect(page.locator(".preview-grid")).toHaveCSS("z-index", "2");
});

test("keeps the outer squares of the tiles on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoAndSettle(page, "/react/recipes/table/");
  // Each tile takes the whole width, and the squares stick to the edges of the
  // screen.
  for (const title of ["Table", "Sortable Columns with Pagination"]) {
    const tileBox = await getTileBoundingBox(page, title);
    expect(tileBox.left).toBe(0);
    expect(tileBox.right).toBe(390);
    expect(tileBox.squaresLeft).toBe(0);
    expect(tileBox.squaresRight).toBe(390);
  }
});

test("selects the bounding box of an active tile in place of the ring", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const tile = page.getByRole("region", {
    name: "Sortable Columns with Pagination",
  });
  await tile.scrollIntoViewIfNeeded();
  await expect
    .poll(() => getEdges(tile))
    .toEqual({
      box: "visible",
      boxBrand: false,
      ring: "hidden",
    });
  await tile.getByText("Payments", { exact: true }).click();
  await expect
    .poll(() => getEdges(tile))
    .toEqual({
      box: "visible",
      boxBrand: true,
      ring: "hidden",
    });
  // The active tile paints above the tiles around it, whose squares share its
  // corners.
  const card = tile.locator("[data-preview-tile]");
  await expect(card).toHaveCSS("z-index", "1");
  await page.keyboard.press("Escape");
  await expect
    .poll(() => getEdges(tile))
    .toEqual({
      box: "visible",
      boxBrand: false,
      ring: "hidden",
    });
});

test("hides the bounding boxes while the code sidebar is open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const tile = page.getByRole("region", { name: "Table", exact: true });
  const boundingBox = tile.locator("[data-tile-bounding-box]");
  const getCode = tile.getByRole("button", { name: "Get code" });
  await expect(boundingBox).toHaveAttribute("aria-hidden", "true");
  await expect(boundingBox).toHaveCSS("visibility", "visible");
  // Astro removes the ssr attribute once the island hydrates, and the button
  // ignores clicks before that.
  await expect(tile.locator("astro-island").first()).not.toHaveAttribute("ssr");
  await getCode.click();
  await expect(boundingBox).toHaveCSS("visibility", "hidden");
  // The rows draw their own lines, and the grid isn't a stacking context, as
  // the code sidebar requires.
  await expect(page.locator(".preview-grid")).toHaveCSS("z-index", "auto");
  await getCode.click();
  await expect(boundingBox).toHaveCSS("visibility", "visible");
});

test("leaves the tiles of a component gallery without bounding boxes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/components/separator/");
  await expect(page.locator(".preview-grid > section")).not.toHaveCount(0);
  await expect(page.locator("[data-tile-bounding-box]")).toHaveCount(0);
  await expect(page.locator("[data-tile-bounding-boxes]")).toHaveCount(0);
});

for (const [path, title, divider] of [
  // A tile that spans the row resizes its preview.
  ["/react/recipes/table/", "Table", true],
  // A page that fills its tile.
  ["/react/recipes/app-shell/", "App Shell", true],
  // Tiles that share their row, inline and in a frame.
  ["/react/recipes/checkbox/", "Checkbox", false],
  ["/react/recipes/dialog/", "Dialog", false],
] as const) {
  test(`keeps the line under the bar of the ${title} tile: ${divider}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await gotoAndSettle(page, path);
    const tile = page.getByRole("region", { name: title, exact: true });
    const bar = tile.locator("[data-tile-bar]");
    const shadow = await bar.evaluate(
      (element) => getComputedStyle(element).boxShadow,
    );
    expect(shadow.includes("inset")).toBe(divider);
    // The bounding box doesn't change the height of the bar.
    await expect(bar).toHaveCSS("height", "46px");
  });
}
