import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders detached content and removes it when unmounted", async () => {
  await expect
    .element(page.getByText("Detached portal content"))
    .toBeInTheDocument();

  await page.getByRole("button", { name: "Toggle portal" }).click();
  await expect
    .element(page.getByText("Detached portal content"))
    .not.toBeInTheDocument();

  await page.getByRole("button", { name: "Toggle portal" }).click();
  await expect
    .element(page.getByText("Detached portal content"))
    .toBeInTheDocument();
});

test("renders a lazy component through a portal", async () => {
  await expect
    .element(page.getByRole("button", { name: "Lazy portal button" }))
    .toBeInTheDocument();
});
