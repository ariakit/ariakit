import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Layers without an edge channel utility use a shorter default edge. Each
// engine resolves the cascade layers and var() fallbacks that turn it off, so
// this runs in every desktop project.

test("edge utilities apply wherever the base styles are in the cascade", () => {
  const borderColor = (label: string) =>
    getComputedStyle(page.getByText(label).element()).borderTopColor;
  const red = borderColor("Class utilities");
  expect(red).not.toBe(borderColor("No edge utility"));
  // Soft assertions report every case that fails, not only the first one.
  for (const label of [
    "Base styles outside a layer",
    "Base styles outside a layer with a bare color",
    "Important base styles",
    "Edge in an earlier layer",
  ]) {
    expect.soft(borderColor(label), label).toBe(red);
  }
});

test("layers inside an edge utility keep the default edge color", async () => {
  const color = getComputedStyle(
    page.getByText("Layer in a plain parent", { exact: true }).element(),
  ).borderTopColor;
  await expect
    .poll(() =>
      getComputedStyle(
        page.getByText("Layer in a red edge parent", { exact: true }).element(),
      ).getPropertyValue("border-top-color"),
    )
    .toBe(color);
});
