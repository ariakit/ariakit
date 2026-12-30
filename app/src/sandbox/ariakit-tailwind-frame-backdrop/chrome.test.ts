import { expect, test, beforeEach, describe } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";

interface Point {
  x: number;
  y: number;
}

async function capturePage() {
  const image = new Image();
  image.src =
    "data:image/png;base64," + (await page.screenshot({ save: false }));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("Missing 2D context");
  }
  context.drawImage(image, 0, 0);
  return context;
}

// Reads the rendered pixels on a line from one point of the page to another,
// one per CSS pixel, in 8-bit sRGB. The Chrome project renders at one device
// pixel per CSS pixel.
function getPixels(context: CanvasRenderingContext2D, from: Point, to: Point) {
  const x = Math.floor(Math.min(from.x, to.x));
  const y = Math.floor(Math.min(from.y, to.y));
  const width = Math.floor(Math.max(from.x, to.x)) - x + 1;
  const height = Math.floor(Math.max(from.y, to.y)) - y + 1;
  const { data } = context.getImageData(x, y, width, height);
  const pixels: number[][] = [];
  for (let index = 0; index < width * height; index++) {
    pixels.push([...data.subarray(index * 4, index * 4 + 3)]);
  }
  return pixels;
}

function getDistance(color: number[], otherColor: number[]) {
  let distance = 0;
  for (const [index, value] of color.entries()) {
    distance += Math.abs(value - (otherColor[index] ?? 0));
  }
  return distance;
}

// Returns the pixel on a line across an edge that differs most from the
// surface. Frames can sit at half-pixel positions, and the browser snaps their
// edges to whole pixels on either side.
function getEdgePixel(pixels: number[][], surface: number[]) {
  let edge = surface;
  for (const pixel of pixels) {
    if (getDistance(pixel, surface) <= getDistance(edge, surface)) continue;
    edge = pixel;
  }
  return edge;
}

// Paints CSS colors over each other on a canvas, the way the page composites
// them, and returns the result in 8-bit sRGB. A style property resolves var()
// and color functions first, since a canvas accepts only plain colors.
function paintColors(element: Locator, colors: string[]) {
  const node = element.element();
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!(node instanceof HTMLElement) || !context) {
    throw new Error("Missing element or 2D context");
  }
  for (const color of colors) {
    node.style.outlineColor = color;
    context.fillStyle = getComputedStyle(node).outlineColor;
    node.style.outlineColor = "";
    context.fillRect(0, 0, 1, 1);
  }
  return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

function expectSameColor(actual: number[], expected: number[]) {
  for (const [index, value] of expected.entries()) {
    // Allow one level for color conversion rounding.
    expect(Math.abs((actual[index] ?? -1) - value)).toBeLessThanOrEqual(1);
  }
}

// Samples the surface just outside the cover, the parent edge above the cover,
// and the cover's left edge, across each edge.
async function getEdgePixels(
  parentFrame: Locator,
  coverFrame: Locator,
  width: number,
) {
  const parent = parentFrame.element().getBoundingClientRect();
  const cover = coverFrame.element().getBoundingClientRect();
  const context = await capturePage();
  const middle = cover.y + cover.height / 2;
  const center = parent.x + parent.width / 2;
  const [outside = []] = getPixels(
    context,
    { x: cover.x - 3, y: middle },
    { x: cover.x - 3, y: middle },
  );
  return {
    parent,
    cover,
    outside,
    parentEdge: getEdgePixel(
      getPixels(
        context,
        { x: center, y: parent.y - width - 2 },
        { x: center, y: parent.y + 1 },
      ),
      outside,
    ),
    coverEdge: getEdgePixel(
      getPixels(
        context,
        { x: cover.x - 1, y: middle },
        { x: cover.x + width + 1, y: middle },
      ),
      outside,
    ),
  };
}

const RING_CASES = [
  ["Ring", 1],
  ["Ring with a lighter cover", 1],
  ["Ring with a darker cover", 1],
  ["Ring on a lighter parent", 1],
  ["Wide ring", 4],
  ["Bold ring", 1],
] as const;

describe("light", () => {
  beforeEach(() => commands.emulateMedia({ colorScheme: "light" }));

  test("draws a parent ring as a border that looks like the ring", async () => {
    for (const [label, width] of RING_CASES) {
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("region", { name: label }).element(),
          ).getPropertyValue("--ak-frame-ring"),
        )
        .toBe(`${width}px`);
      const cover = page.getByRole("region", { name: `${label} cover` });
      await expect
        .poll(() =>
          getComputedStyle(cover.element()).getPropertyValue(
            "border-left-width",
          ),
        )
        .toBe(`${width}px`);
      await expect
        .poll(() =>
          getComputedStyle(cover.element()).getPropertyValue("--ak-frame-ring"),
        )
        .toBe("0px");
      const pixels = await getEdgePixels(
        page.getByRole("region", { name: label }),
        cover,
        width,
      );
      // The border lies on the parent ring and covers it.
      expect(pixels.cover.x).toBe(pixels.parent.x - width);
      // Lighter and darker covers paint the parent surface under the border, so
      // the border composites like the parent ring.
      expectSameColor(pixels.coverEdge, pixels.parentEdge);
    }
  });

  test("leaves no rim under a hidden ring", async () => {
    const pixels = await getEdgePixels(
      page.getByRole("region", { name: "Hidden ring" }),
      page.getByRole("region", { name: "Hidden ring cover" }),
      1,
    );
    expectSameColor(pixels.coverEdge, pixels.outside);
  });

  test("counts the contrast boost once", async () => {
    for (const contrast of ["no-preference", "more"] as const) {
      await commands.emulateMedia({ contrast });
      const edge = getComputedStyle(
        page.getByRole("region", { name: "Ring" }).element(),
      ).getPropertyValue("--ak-edge");
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("region", { name: "Ring cover" }).element(),
          ).getPropertyValue("border-left-color"),
        )
        .toBe(edge);
      const pixels = await getEdgePixels(
        page.getByRole("region", { name: "Ring" }),
        page.getByRole("region", { name: "Ring cover" }),
        1,
      );
      expectSameColor(pixels.coverEdge, pixels.parentEdge);
    }
  });

  test("keeps explicit edge weights", async () => {
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByRole("region", { name: "Explicit weight cover" }).element(),
        ).getPropertyValue("border-left-color"),
      )
      .toMatch(/\/ 0\.2\)$/);
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByRole("region", { name: "Raw edge cover" }).element(),
        ).getPropertyValue("border-left-color"),
      )
      .not.toMatch(/\//);
  });

  test("paints a chosen backdrop under the border", async () => {
    const cover = page.getByRole("region", { name: "Chosen backdrop cover" });
    const style = getComputedStyle(cover.element());
    const expected = [
      style.getPropertyValue("--color-red-200"),
      style.borderLeftColor,
    ];
    const pixels = await getEdgePixels(
      page.getByRole("region", { name: "Chosen backdrop" }),
      cover,
      1,
    );
    expectSameColor(pixels.coverEdge, paintColors(cover, expected));
  });

  test("publishes the surface under each frame edge", () => {
    const parentLayer = paintColors(
      page.getByRole("region", { name: "Ring" }),
      ["var(--ak-layer)"],
    );
    for (const label of ["Ring", "Ring with a lighter cover"]) {
      // A ring paints over the parent layer.
      expectSameColor(
        paintColors(page.getByRole("region", { name: label }), [
          "var(--ak-frame-backdrop)",
        ]),
        paintColors(page.getByRole("region", { name: label }), [
          "var(--ak-layer-parent)",
        ]),
      );
      // A border on a parent ring paints over the backdrop.
      expectSameColor(
        paintColors(page.getByRole("region", { name: `${label} cover` }), [
          "var(--ak-frame-backdrop)",
        ]),
        parentLayer,
      );
    }
    // A plain border paints over the element's own layer.
    const cover = page.getByRole("region", { name: "Border cover" });
    expectSameColor(
      paintColors(cover, ["var(--ak-frame-backdrop)"]),
      paintColors(cover, ["var(--ak-layer)"]),
    );
    expectSameColor(
      paintColors(page.getByRole("region", { name: "Chosen backdrop cover" }), [
        "var(--ak-frame-backdrop)",
      ]),
      paintColors(page.getByRole("region", { name: "Chosen backdrop cover" }), [
        "var(--color-red-200)",
      ]),
    );
  });

  test("draws a cover with a margin like a ring over the parent layer", async () => {
    const cover = page.getByRole("region", {
      name: "Cover with a margin cover",
    });
    await expect.element(cover).toHaveStyle("border-left-width: 1px");
    await expect
      .poll(() =>
        getComputedStyle(cover.element()).getPropertyValue("--ak-frame-ring"),
      )
      .toBe("0px");
    // The margin keeps the cover inside the parent, over the parent layer,
    // which is also the backdrop, so the border looks like the parent ring.
    const pixels = await getEdgePixels(
      page.getByRole("region", { name: "Cover with a margin" }),
      cover,
      1,
    );
    expect(pixels.cover.x).toBeGreaterThan(pixels.parent.x);
    expectSameColor(pixels.coverEdge, pixels.parentEdge);
  });

  test("keeps an inherited ring without the backdrop", async () => {
    const cover = page.getByRole("region", { name: "Without backdrop cover" });
    await expect.element(cover).toHaveStyle("border-left-width: 0px");
    await expect
      .poll(() =>
        getComputedStyle(cover.element()).getPropertyValue("--ak-frame-ring"),
      )
      .toBe("1px");
    await expect.element(cover).toHaveStyle("background-image: none");
  });

  test("paints nothing with the backdrop alone", async () => {
    const cover = page.getByRole("region", { name: "Backdrop only cover" });
    await expect.element(cover).toHaveStyle("border-left-width: 0px");
    await expect
      .poll(() =>
        getComputedStyle(cover.element()).getPropertyValue("--ak-frame-ring"),
      )
      .toBe("0px");
    // Any background layers stay transparent without an inherited edge.
    const colors =
      getComputedStyle(cover.element()).backgroundImage.match(
        /oklch\([^)]*\)/g,
      ) ?? [];
    for (const color of colors) {
      expect(color).toMatch(/\/ 0\)$/);
    }
  });

  test("draws no border under a parent without an edge", async () => {
    await expect
      .element(page.getByRole("region", { name: "No edge cover" }))
      .toHaveStyle("border-left-width: 0px");
  });
});

describe("dark", () => {
  beforeEach(() => commands.emulateMedia({ colorScheme: "dark" }));

  test("keeps a plain border on a parent border", async () => {
    for (const [label, width] of RING_CASES) {
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("region", { name: label }).element(),
          ).getPropertyValue("--ak-frame-ring"),
        )
        .toBe("0px");
      const cover = page.getByRole("region", { name: `${label} cover` });
      await expect
        .poll(() =>
          getComputedStyle(cover.element()).getPropertyValue(
            "border-left-width",
          ),
        )
        .toBe(`${width}px`);
      const style = getComputedStyle(cover.element());
      const expected = [style.backgroundColor, style.borderLeftColor];
      const pixels = await getEdgePixels(
        page.getByRole("region", { name: label }),
        cover,
        width,
      );
      expectSameColor(pixels.coverEdge, paintColors(cover, expected));
    }
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  describe(colorScheme, () => {
    beforeEach(() => commands.emulateMedia({ colorScheme }));

    test("keeps the parent edge width in forced colors", async () => {
      await commands.emulateMedia({ forcedColors: "active" });
      for (const [label, width] of RING_CASES) {
        const cover = page.getByRole("region", { name: `${label} cover` });
        await expect
          .poll(() =>
            getComputedStyle(cover.element()).getPropertyValue(
              "border-left-width",
            ),
          )
          .toBe(`${width}px`);
        // Forced colors remove the gradients under the border.
        await expect
          .poll(() =>
            getComputedStyle(cover.element()).getPropertyValue(
              "background-image",
            ),
          )
          .toMatch(/^none(, none)*$/);
      }
    });
  });
}
