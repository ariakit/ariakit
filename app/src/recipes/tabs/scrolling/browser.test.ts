import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8757
test("moves focus from the page to the selected tab", async () => {
  const list = page.getByRole("tablist", { name: "Documentation" });
  // Firefox makes the strip a tab stop only while it can scroll.
  await expect.element(list).toHaveAttribute("data-scroller-overflow", "x");
  await userEvent.tab();
  await expect
    .element(page.getByRole("tab", { name: "Overview" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Next tabs" }))
    .toHaveFocus();
});
