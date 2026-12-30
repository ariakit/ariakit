import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("lines up the first icon and keeps the same gap on each step", () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const firstIcon = getBox(trail.getByCss("svg").first());
  const offset = Math.abs(firstIcon.left - getBox(trail).left);
  expect(offset).toBeLessThan(0.5);
  const getGap = (name: string) => {
    const link = page.getByRole("link", { name }).element();
    const icon = link.querySelector("svg")?.getBoundingClientRect();
    const label = link.lastElementChild?.getBoundingClientRect();
    return (label?.left ?? 0) - (icon?.right ?? 0);
  };
  expect(getGap("Northwind")).toBe(getGap("Field photos"));
});

test("names each step by its text", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect
    .element(trail.getByRole("link", { name: "Northwind" }))
    .toBeInTheDocument();
  await expect
    .element(trail.getByRole("link", { name: "Field photos" }))
    .toBeInTheDocument();
  const current = trail
    .getByText("Harbor at dawn")
    .element()
    .closest("[aria-current]");
  expect(current).toHaveAttribute("aria-current", "page");
});
