import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("shows the ancestors after the request", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const northwind = page.getByRole("link", { name: "Northwind" });
  await expect.element(trail).toHaveAttribute("aria-busy", "true");
  await expect.element(northwind).not.toBeInTheDocument();
  await expect
    .element(page.getByText("Latency by region"))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(page.getByRole("link", { name: "Observability" }))
    .toBeVisible();
  await expect.element(northwind).toBeVisible();
  await expect.element(trail).toHaveAttribute("aria-busy", "false");
});

test("replaces the links while a reload runs", async () => {
  const reload = page.getByRole("button", { name: "Reload" });
  await expect.element(reload).toBeEnabled();
  await reload.click();
  await expect
    .element(page.getByRole("link", { name: "Northwind" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("link", { name: "Northwind" }))
    .toBeVisible();
});

test("animates the placeholders and keeps the layout", async () => {
  const reload = page.getByRole("button", { name: "Reload" });
  const current = page.getByText("Latency by region");
  await expect
    .element(page.getByRole("link", { name: "Northwind" }))
    .toBeVisible();
  const loadedReload = getBox(reload);
  const loadedCurrent = getBox(current);
  await reload.click();
  await expect
    .element(page.getByRole("link", { name: "Northwind" }))
    .not.toBeInTheDocument();
  // Parts animate only inside a skeleton root that is loading.
  await expect
    .element(page.getByCss(".ui-skeleton--animate-shimmer"))
    .toHaveLength(1);
  const loadingReload = getBox(reload);
  const loadingCurrent = getBox(current);
  expect(loadingReload.y).toBe(loadedReload.y);
  expect(loadingCurrent.y).toBe(loadedCurrent.y);
  // The placeholders can't know the width of the text that replaces them, so
  // the last step moves by a few pixels at most.
  const shift = Math.abs(loadingCurrent.x - loadedCurrent.x);
  expect(shift).toBeLessThan(4);
});
