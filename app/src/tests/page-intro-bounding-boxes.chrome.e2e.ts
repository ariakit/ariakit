import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { getBoundingBoxSquares } from "./bounding-box.e2e-helper.ts";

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
      const clip = boundingBox
        .closest(".ui-shell-content-grid")
        ?.getBoundingClientRect();
      return {
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        clipLeft: clip?.left ?? 0,
        clipRight: clip?.right ?? 0,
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

for (const path of [
  "/react/recipes/pattern/",
  "/react/components/separator/",
]) {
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
        // The squares show whole in main. Where they fit, they center on the
        // line outside the cell. On a narrow screen, the cells reach the edges
        // of the screen, and the squares there stick to them.
        expect(boundingBox.squaresLeft).toBeGreaterThanOrEqual(
          boundingBox.clipLeft,
        );
        expect(boundingBox.squaresRight).toBeLessThanOrEqual(
          boundingBox.clipRight,
        );
        if (boundingBox.left - 4 >= boundingBox.clipLeft) {
          expect(boundingBox.squaresLeft).toBe(boundingBox.left - 4);
        } else {
          expect(boundingBox.squaresLeft).toBe(boundingBox.clipLeft);
        }
        if (boundingBox.right + 4 <= boundingBox.clipRight) {
          expect(boundingBox.squaresRight).toBe(boundingBox.right + 4);
        } else {
          expect(boundingBox.squaresRight).toBe(boundingBox.clipRight);
        }
      }
    });
  }
}

test("hides the bounding boxes of the intro in print and forced colors", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/pattern/");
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
  await gotoAndSettle(page, "/react/recipes/pattern/");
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
