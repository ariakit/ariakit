import { expect, test, beforeEach, describe } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getContrastRatio, paint } from "#app/test-utils/browser/contrast.ts";

const SURFACES = [
  "light canvas",
  "light tinted surface",
  "light danger surface",
  "dark canvas",
  "dark tinted surface",
  "dark saturated surface",
  "dark danger surface",
  "black surface",
];

const FLOORED_FIELDS = [
  "Default edge",
  "Transparent edge",
  "Saturated fill",
  "Recessed field",
  "Raised ring field",
  "Recessed ring field",
  "Warning edge",
  "Danger edge",
  "Vivid edge",
  "Near edge",
  "Translucent edge",
];

// Colored edges that have a twin without the floor.
const COLORED_FIELDS = ["Danger edge", "Vivid edge", "Near edge"];

// The floor aims 2.5% over its ratio, so an edge under that margin moves.
const EDGE_CONTRAST_MARGIN = 1.025;

/**
 * Returns the painted edge of the field and the background of the surface
 * around the field in sRGB. A border paints over the field background, and a
 * ring paints over the surface.
 */
function getPaintedColors(field: Locator) {
  const element = field.element();
  const style = getComputedStyle(element);
  const surfaceElement = element.parentElement?.closest("section");
  if (!surfaceElement) throw new Error("Missing surface");
  const surfaceColor = getComputedStyle(surfaceElement).backgroundColor;
  // The ring has the border color, and a ring field has no border width.
  const backdrop =
    style.borderTopWidth === "0px" ? surfaceColor : style.backgroundColor;
  return {
    edge: paint(backdrop, style.borderTopColor),
    surface: paint(surfaceColor),
  };
}

function getContrast({ edge, surface }: { edge: number[]; surface: number[] }) {
  return getContrastRatio(edge, surface);
}

/**
 * Returns the WCAG contrast between the painted edge of the field and the
 * background of the surface around the field.
 */
function getEdgeContrast(field: Locator) {
  return getContrast(getPaintedColors(field));
}

// The floor is 3:1, raised by half in contrast-more, and scaled toward 1:1 by
// the default disabled contrast scale of 0.25.
for (const [contrast, target, disabledTarget] of [
  ["no-preference", 3, 1.5],
  ["more", 4.5, 1 + (3 * (1 + 0.5 * 0.25) - 1) * 0.25],
] as const) {
  describe(contrast, () => {
    beforeEach(() => commands.emulateMedia({ contrast }));

    // https://github.com/ariakit/ariakit/issues/8050
    test(`edges reach the floor against the surface (${contrast})`, async () => {
      for (const surface of SURFACES) {
        for (const name of FLOORED_FIELDS) {
          const label = `${name} on ${surface}`;
          await expect
            .poll(
              () => getEdgeContrast(page.getByRole("textbox", { name: label })),
              {
                message: label,
              },
            )
            .toBeGreaterThanOrEqual(target);
        }
        const label = `Disabled field on ${surface}`;
        await expect
          .poll(
            () => getEdgeContrast(page.getByRole("textbox", { name: label })),
            { message: label },
          )
          .toBeGreaterThanOrEqual(disabledTarget);
      }
    });

    // A colored edge that already passes paints as it does without the floor.
    // The near edges pass by a small margin on the canvases, and the black
    // surface leaves no luminance to encode.
    // https://github.com/ariakit/ariakit/issues/8050
    test(`keeps colored edges that pass (${contrast})`, () => {
      const compared: string[] = [];
      for (const surface of SURFACES) {
        for (const name of COLORED_FIELDS) {
          const label = `${name} on ${surface}`;
          const regular = getPaintedColors(
            page.getByRole("textbox", {
              name: `${name} without floor on ${surface}`,
            }),
          );
          if (getContrast(regular) < target * EDGE_CONTRAST_MARGIN) continue;
          compared.push(label);
          const floored = getPaintedColors(
            page.getByRole("textbox", { name: label }),
          );
          for (const [index, channel] of floored.edge.entries()) {
            const expected = regular.edge[index];
            if (expected == null) continue;
            // Firefox stores the alpha that carries the parent luminance in 8
            // bits, which can move a passing edge by one 8-bit level.
            expect(channel, label).toBeCloseTo(expected, 2);
          }
        }
      }
      // The contrast-more push moves the near edges away from the floor.
      if (contrast !== "no-preference") return;
      expect(compared).toContain("Near edge on light canvas");
      expect(compared).toContain("Near edge on dark canvas");
    });
  });
}

// A raw edge without a color has the layer color at full alpha, as on a checked
// checkbox. The floor can't raise that alpha, and it fades chroma only near
// black and white, so the edge keeps its color.
// https://github.com/ariakit/ariakit/issues/8050
test("keeps the color of a raw edge without a color", () => {
  for (const surface of SURFACES) {
    const floored = page.getByRole("textbox", {
      name: `Raw layer edge on ${surface}`,
    });
    const regular = page.getByRole("textbox", {
      name: `Raw layer edge without floor on ${surface}`,
    });
    expect(getEdgeContrast(floored)).toBeCloseTo(getEdgeContrast(regular), 2);
  }
});

// A white edge paints over the fill. The darkest channel of this blue fill is
// near 0, so measuring the fill by that channel alone took the edge to about
// 6:1 on dark surfaces, twice the ratio.
test("keeps a white edge close to the floor over a saturated fill", () => {
  for (const surface of [
    "dark canvas",
    "dark tinted surface",
    "black surface",
  ]) {
    const label = `Saturated fill on ${surface}`;
    const contrast = getEdgeContrast(
      page.getByRole("textbox", { name: label }),
    );
    expect(contrast, label).toBeGreaterThanOrEqual(3);
    expect(contrast, label).toBeLessThan(4.5);
  }
});

// https://github.com/ariakit/ariakit/issues/8050
test("keeps a neutral edge translucent black or white", () => {
  // Black or white with no chroma and an alpha under 1. Engines can serialize
  // float noise, such as 4.8e-7 for 0.
  for (const [surface, lightness] of [
    ["light canvas", 0],
    ["dark canvas", 1],
  ] as const) {
    const field = page.getByRole("textbox", {
      name: `Default edge on ${surface}`,
    });
    const edge = getComputedStyle(field.element()).borderTopColor;
    const channels = /^oklch\((\S+) (\S+) \S+ \/ (\S+)\)$/.exec(edge);
    expect(channels, edge).not.toBeNull();
    const [, l = "", c = "", alpha = ""] = channels ?? [];
    expect(Number(l)).toBeCloseTo(lightness, 3);
    expect(Number(c)).toBeCloseTo(0, 3);
    expect(Number(alpha)).toBeLessThan(1);
  }
});

// https://github.com/ariakit/ariakit/issues/8050
test("makes a colored edge solid", () => {
  for (const surface of SURFACES) {
    const field = page.getByRole("textbox", {
      name: `Translucent edge on ${surface}`,
    });
    const edge = getComputedStyle(field.element()).borderTopColor;
    expect(edge).not.toContain("/");
  }
});
