import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { getCrosshairEdges } from "./crosshair.e2e-helper.ts";

// Returns the box of the window of a tile and the extent of its crosshairs.
async function getTileCrosshair(page: Page, title: string) {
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
    .locator("[data-preview-card]")
    .evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { left, right };
    });
  const corners = await getCrosshairEdges(page, "[data-tile-crosshair]");
  const tileCorners = corners[index];
  if (!tileCorners) throw new Error(`The tile ${title} has no crosshairs`);
  return {
    ...box,
    crosshairLeft: tileCorners.left,
    crosshairRight: tileCorners.right,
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
function isBrand(tile: Locator) {
  return tile.evaluate((element) => {
    const probe = document.createElement("div");
    probe.style.color = "var(--color-brand)";
    document.body.append(probe);
    const brand = getComputedStyle(probe).color;
    probe.remove();
    const crosshair = element.querySelector("[data-tile-crosshair]");
    if (!crosshair) return null;
    return getComputedStyle(crosshair).boxShadow.includes(brand);
  });
}

async function getPixel(page: Page, x: number, y: number) {
  const clip = { x, y, width: 1, height: 1 };
  return [...PNG.sync.read(await page.screenshot({ clip })).data];
}

for (const { width, gutter } of [
  { width: 1440, gutter: 28 },
  { width: 390, gutter: 16 },
]) {
  test(`shows the crosshairs of the tiles whole in the gutters at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await gotoAndSettle(page, "/react/recipes/table/");
    const tile = await getTileCrosshair(page, "Table");
    const main = await getBox(page, "main > .ui-shell-main-body");
    const { paddingLeft } = await page
      .locator("main > .ui-shell-main-body")
      .evaluate((element) => {
        const { paddingLeft } = getComputedStyle(element);
        return { paddingLeft: Number.parseFloat(paddingLeft) };
      });
    expect(tile.left - main.left - paddingLeft).toBe(gutter);
    // Each crosshair centers on the line outside the tile, and its arms reach
    // 6px past that line.
    expect(tile.crosshairLeft).toBe(tile.left - 7);
    expect(tile.crosshairRight).toBe(tile.right + 7);
    expect(tile.crosshairLeft).toBeGreaterThan(main.left);
  });
}

test("gives an active tile brand crosshairs and a brand outline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const tile = page.getByRole("region", {
    name: "Sortable Columns with Pagination",
  });
  await tile.scrollIntoViewIfNeeded();
  await expect.poll(() => isBrand(tile)).toBe(false);
  await tile.getByText("Payments", { exact: true }).click();
  await expect.poll(() => isBrand(tile)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => isBrand(tile)).toBe(false);
});

test("paints the brand crosshairs of an active tile over the tiles around it", async ({
  page,
}) => {
  // With this width, the tiles start and end on whole pixels.
  await page.setViewportSize({ width: 1441, height: 1000 });
  await gotoAndSettle(page, "/react/recipes/checkbox/");
  // The first tile shares its corners with tiles that come after it, which
  // paint over it by default.
  const tile = page.getByRole("region", { name: "Checkbox", exact: true });
  await tile.scrollIntoViewIfNeeded();
  await tile.locator("[data-tile-bar]").click({ position: { x: 4, y: 4 } });
  await expect.poll(() => isBrand(tile)).toBe(true);
  const box = await tile.locator("[data-preview-card]").boundingBox();
  if (!box) throw new Error("The tile has no box");
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const brand = await getPixel(page, box.x - 1, box.y + box.height / 2);
  // The last pixel of the horizontal arm of each crosshair, on the line above
  // or below the tile.
  expect({
    topLeft: await getPixel(page, box.x - 7, box.y - 1),
    topRight: await getPixel(page, right + 6, box.y - 1),
    bottomLeft: await getPixel(page, box.x - 7, bottom),
    bottomRight: await getPixel(page, right + 6, bottom),
  }).toEqual({
    topLeft: brand,
    topRight: brand,
    bottomLeft: brand,
    bottomRight: brand,
  });
});

test("joins the preview of a component with its code", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await gotoAndSettle(page, "/react/components/separator/");
  const example = page.getByRole("region", { name: "Separator", exact: true });
  const card = example.locator("[data-preview-card]");
  const code = example.locator("[data-code-box]");
  await expect(code.getByText("index.tsx")).toBeVisible();
  await expect(card.getByRole("button", { name: "Code" })).toHaveCount(0);
  const [cardBox, codeBox] = await Promise.all([
    card.boundingBox(),
    code.boundingBox(),
  ]);
  if (!cardBox || !codeBox) throw new Error("The example has no boxes");
  // The boxes share the line of 1px between them, and are a little wider than
  // the text, but not as wide as main.
  expect(codeBox.y - (cardBox.y + cardBox.height)).toBe(1);
  expect(codeBox.x).toBe(cardBox.x);
  expect(codeBox.width).toBe(cardBox.width);
  expect(codeBox.width).toBe(704);
  // Each box has crosshairs on its four corners.
  await expect(example.locator("[data-crosshair]")).toHaveCount(2);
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
    // The crosshairs don't change the height of the bar.
    await expect(bar).toHaveCSS("height", "46px");
  });
}
