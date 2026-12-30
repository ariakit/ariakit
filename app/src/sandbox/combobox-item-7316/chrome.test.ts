import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/7316
test("uses the explicit store role under another popup", async () => {
  const listbox = page.getByRole("listbox", { name: "Inner list" });
  await expect
    .element(listbox.getByRole("option", { name: "Inner item" }))
    .toBeInTheDocument();
});

// Reproduces https://github.com/ariakit/ariakit/issues/7316
test("uses the explicit store role without a provider", async () => {
  const menu = page.getByRole("menu", { name: "Standalone menu" });
  await expect
    .element(menu.getByRole("menuitem", { name: "Standalone item" }))
    .toBeInTheDocument();
});
