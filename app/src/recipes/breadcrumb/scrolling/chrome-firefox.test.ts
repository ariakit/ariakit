import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Safari leaves links out of the Tab order by default.
test("moves focus from the page to the first link", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  // Firefox makes the row a tab stop only while it can scroll.
  await expect.element(trail).toHaveAttribute("data-scroller-overflow", "x");
  await userEvent.tab();
  await expect
    .element(trail.getByRole("link", { name: "Northwind" }))
    .toHaveFocus();
});
