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
