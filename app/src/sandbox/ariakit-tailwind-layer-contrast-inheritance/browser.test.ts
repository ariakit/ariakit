import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

function getBackgroundColor(layer: Locator) {
  return getComputedStyle(layer.element()).backgroundColor;
}

test("moves a bare layer below a contrast change out of the forbidden range", () => {
  const parentColor = getBackgroundColor(
    page.getByRole("region", { name: "Mid gray layer" }),
  );
  const sameContrastColor = getBackgroundColor(
    page.getByRole("region", { name: "Bare layer at the same contrast" }),
  );
  const belowChangeColor = getBackgroundColor(
    page.getByRole("region", { name: "Bare layer below a contrast change" }),
  );
  const ownContrastColor = getBackgroundColor(
    page.getByRole("region", { name: "Bare layer with its own contrast" }),
  );

  expect(sameContrastColor).toBe(parentColor);
  expect(belowChangeColor).not.toBe(parentColor);
  expect(ownContrastColor).toBe(belowChangeColor);
});

// https://github.com/ariakit/ariakit/pull/8847#discussion_r4923213742
test("computes a bare layer below a layer with chroma bounds", () => {
  const minChromaColor = getBackgroundColor(
    page.getByRole("region", { name: "Layer with a minimum chroma" }),
  );
  const belowMinChromaColor = getBackgroundColor(
    page.getByRole("region", { name: "Bare layer below a minimum chroma" }),
  );
  const maxChromaColor = getBackgroundColor(
    page.getByRole("region", { name: "Layer with a maximum chroma" }),
  );
  const belowMaxChromaColor = getBackgroundColor(
    page.getByRole("region", { name: "Bare layer below a maximum chroma" }),
  );

  expect(belowMinChromaColor).not.toBe(minChromaColor);
  expect(belowMaxChromaColor).not.toBe(maxChromaColor);
});

test("keeps the push and bounds when an offset returns to zero", () => {
  const layer = page.getByText("Bounded push with offset");
  const color = getBackgroundColor(
    page.getByText("Bounded push", { exact: true }),
  );
  expect(getBackgroundColor(layer)).toBe(color);
  layer.element().style.setProperty("--offset", "0.2");
  // A push of 10 plus an offset of 20 reaches the same lightness as a push of 30.
  // Both are below the upper bound.
  const pushed = getBackgroundColor(page.getByText("Larger push"));
  expect(pushed).not.toBe(color);
  expect(getBackgroundColor(layer)).toBe(pushed);
  layer.element().style.setProperty("--offset", "0");
  expect(getBackgroundColor(layer)).toBe(color);
});

test("keeps the state channel when an offset is unset", () => {
  const layer = page.getByText("Darker state with optional offset");
  const color = getBackgroundColor(
    page.getByText("Darker state", { exact: true }),
  );
  expect(color).toBe("oklch(0.75 0 0)");
  expect(getBackgroundColor(layer)).toBe(color);
  layer.element().style.setProperty("--offset", "0.1");
  expect(getBackgroundColor(layer)).not.toBe(color);
  layer.element().style.removeProperty("--offset");
  expect(getBackgroundColor(layer)).toBe(color);
});

// At the limit, float noise could put the color inside the forbidden range,
// which then moved it to the other end.
test("keeps an offset that ends at the limit of the forbidden range", () => {
  const getLightness = (layer: Locator) => {
    const [lightness = ""] = getBackgroundColor(layer).match(/[\d.]+/) ?? [];
    return Number.parseFloat(lightness);
  };
  const blue = getLightness(page.getByRole("region", { name: "Blue layer" }));
  const layerBack = getLightness(page.getByText("Layer offsets back"));
  const stateBack = getLightness(page.getByText("State offset back"));
  expect(layerBack).toBeCloseTo(blue, 3);
  expect(stateBack).toBeCloseTo(blue, 3);
  expect(getLightness(page.getByText("Offset to the limit"))).toBeCloseTo(
    0.55,
    3,
  );
  expect(getLightness(page.getByText("Push to the limit"))).toBeCloseTo(
    0.725,
    3,
  );
  expect(getLightness(page.getByText("Offset from below"))).toBeCloseTo(
    0.55,
    3,
  );
});
