import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8495
test("puts the area of a wide table in the tab order with its caption", async () => {
  const area = page.getByRole("group", { name: "Office opening hours" });
  await expect.element(area).toHaveAttribute("data-scroller-overflow", "x");
  await userEvent.tab();
  await expect.element(area).toHaveFocus();
});
