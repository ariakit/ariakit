import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8086
test("hide the menu after hovering outside while the page re-renders", async () => {
  const menu = page.getByRole("menu", { name: "Actions" });

  await page.getByRole("button", { name: "Actions" }).hover();
  await expect.element(menu).toBeVisible();
  await page.getByText(/^Pointer:/).hover();
  await expect.element(menu).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8086
test("hide a shared menu after hovering outside while the page re-renders", async () => {
  const item = page.getByRole("menuitem", { name: "Align" });

  await page.getByRole("button", { name: "Arrange" }).hover();
  await expect.element(item).toBeVisible();
  await page.getByText(/^Pointer:/).hover();
  await expect.element(item).not.toBeInTheDocument();
});
