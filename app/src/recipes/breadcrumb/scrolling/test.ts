import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// The reversed row must not reverse the steps for the keyboard.
test("tabs through the steps in source order", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  trail.getByRole("link", { name: "Northwind" }).element().focus();
  await userEvent.tab();
  await expect
    .element(trail.getByRole("link", { name: "Regional operations" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(trail.getByRole("link", { name: "Distribution centers" }))
    .toHaveFocus();
});
