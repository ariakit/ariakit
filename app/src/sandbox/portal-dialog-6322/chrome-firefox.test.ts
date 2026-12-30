import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6322
test("typing into a portal with an inline portalRef keeps focus and value", async () => {
  await page.getByRole("textbox", { name: "Notes" }).click();
  await userEvent.keyboard("hello");

  // Before the fix, the portal node is recreated on every keystroke and focus
  // falls back to the body, so only "h" lands in the field.
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .toHaveValue("hello");
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .toHaveFocus();
});
