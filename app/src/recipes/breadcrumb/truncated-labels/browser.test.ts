import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("clips the chosen steps on one row and keeps the others whole", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const regional = trail.getByRole("link", {
    name: "Regional operations and logistics",
  });
  const label = regional.getByCss(".ui-breadcrumb-label--truncate");
  await expect
    .poll(() => label.element().scrollHeight > label.element().clientHeight)
    .toBe(true);
  const boxes = [
    getBox(trail.getByRole("link", { name: "Northwind" })),
    getBox(regional),
    getBox(trail.getByText("Audit")),
  ];
  const tops = boxes.map((box) => box.y);
  expect(new Set(tops).size).toBe(1);
  const first = trail.getByRole("link", { name: "Northwind" });
  expect(first.element().scrollWidth <= first.element().clientWidth).toBe(true);
});

test("keeps the current step in view at the narrowest preview width", async () => {
  await page.viewport(320, 600);
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const current = trail.getByCss("[aria-current]");
  expect(getBox(current).right).toBeLessThanOrEqual(getBox(trail).right);
});

test("keeps room for a wide letter and the ellipsis at the minimum width", async () => {
  await page.viewport(240, 600);
  const label = page
    .getByRole("link", { name: "Regional operations and logistics" })
    .getByCss(".ui-breadcrumb-label--truncate");
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("Missing canvas context");
  context.font = getComputedStyle(label.element()).font;
  const needed = context.measureText("W…").width;
  expect(getBox(label).width).toBeGreaterThanOrEqual(needed);
});
