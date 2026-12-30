import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { getBoundingBoxSquares } from "./bounding-box.e2e-helper.ts";

// The cells and their boxes come from Pattern.
test.skip(...withoutPlus);

const INTRO_BOXES = ".ui-shell-main-intro .ui-pattern-cells .ui-bounding-box";

// Returns the bounding boxes of the cells of the intro in order: the trail, the
// title, and the description. The brand token and the computed edge write the
// same color in different formats, so an element with the brand color resolves
// the token as the browser writes the edge.
async function getIntroBoxes(page: Page) {
  const squares = await getBoundingBoxSquares(page, INTRO_BOXES);
  const boxes = await page.locator(INTRO_BOXES).evaluateAll((elements) => {
    const probe = document.createElement("div");
    probe.style.color = "var(--color-brand)";
    document.body.append(probe);
    const brand = getComputedStyle(probe).color;
    probe.remove();
    return elements.map((boundingBox) => {
      const box = boundingBox.getBoundingClientRect();
      const style = getComputedStyle(boundingBox);
      const intro = boundingBox.closest(".ui-shell-main-intro");
      const main = intro?.getBoundingClientRect();
      const gutter = intro
        ? getComputedStyle(intro).getPropertyValue("--shell-gutter")
        : "";
      return {
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        mainLeft: main?.left ?? 0,
        mainRight: main?.right ?? 0,
        gutter: Number.parseFloat(gutter),
        brand: style.boxShadow.includes(brand),
        display: style.display,
        hidden: boundingBox.getAttribute("aria-hidden"),
      };
    });
  });
  return boxes.map((boundingBox, index) => ({
    ...boundingBox,
    squaresLeft: squares[index]?.left ?? Number.NaN,
    squaresRight: squares[index]?.right ?? Number.NaN,
  }));
}

for (const path of ["/react/recipes/table/", "/react/components/separator/"]) {
  for (const width of [390, 701, 1100, 1440]) {
    test(`outlines the cells of the intro of ${path} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoAndSettle(page, path);
      const boxes = await getIntroBoxes(page);
      const [trail, title, description] = boxes;
      if (!trail || !title || !description) {
        throw new Error("The intro has no bounding boxes for its three cells");
      }
      expect(boxes).toHaveLength(3);
      // The cells are one gutter apart, and their boxes share the line in it.
      expect(title.top).toBe(trail.bottom + 1);
      expect(description.top).toBe(title.bottom + 1);
      // Only the title has the brand edge, and it paints over the others.
      expect(boxes.map((boundingBox) => boundingBox.brand)).toEqual([
        false,
        true,
        false,
      ]);
      for (const boundingBox of boxes) {
        expect(boundingBox.hidden).toBe("true");
        // The boxes keep the gutter from the edges of main, so their lines and
        // their squares, centered on the lines, show whole.
        expect(boundingBox.left - boundingBox.mainLeft).toBeGreaterThanOrEqual(
          boundingBox.gutter,
        );
        expect(
          boundingBox.mainRight - boundingBox.right,
        ).toBeGreaterThanOrEqual(boundingBox.gutter);
        expect(boundingBox.squaresLeft).toBe(boundingBox.left - 4);
        expect(boundingBox.squaresRight).toBe(boundingBox.right + 4);
      }
    });
  }
}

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
    page.locator("#api").getByRole("heading", { level: 2 }),
  );
  return title - body;
}

// Where the wide column has room, the cells hang one side room past the content
// column, so the title lines up with the text of the body. Where it doesn't,
// the boxes keep the gutter, and the title moves in by that room.
for (const [width, room] of [
  [390, 16],
  [900, 16],
  [1440, 0],
] as const) {
  test(`places the title of the intro at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/components/separator/");
    expect(await getTitleOffset(page)).toBe(room);
  });
}

// Print and forced colors hide the bounding boxes, so the title stays in line
// with the body there.
test("keeps the title of the intro in line without bounding boxes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await gotoAndSettle(page, "/react/components/separator/");
  for (const media of [
    { media: "print" },
    { media: "screen", forcedColors: "active" },
  ] as const) {
    await page.emulateMedia(media);
    expect(await getTitleOffset(page)).toBe(0);
  }
});

test("hides the bounding boxes of the intro in print and forced colors", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/table/");
  const boxes = page.locator(INTRO_BOXES);
  const getDisplays = () =>
    boxes.evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).display),
    );
  expect(await getDisplays()).toEqual(["grid", "grid", "grid"]);
  for (const media of [
    { media: "print" },
    { media: "screen", forcedColors: "active" },
  ] as const) {
    await page.emulateMedia(media);
    expect(await getDisplays()).toEqual(["none", "none", "none"]);
  }
});

test("keeps the brand line of the title over the shared lines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const [, title] = await getIntroBoxes(page);
  if (!title) throw new Error("The intro has no bounding box for the title");
  // The start line of the title is its own. The bottom line is in the gutter
  // that the title shares with the description after it, whose bounding box
  // would paint its neutral line there without the brand one above it.
  const pixel = (x: number, y: number) =>
    page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  const startLine = await pixel(title.left - 1, (title.top + title.bottom) / 2);
  const sharedLine = await pixel((title.left + title.right) / 2, title.bottom);
  expect(sharedLine.equals(startLine)).toBe(true);
});
