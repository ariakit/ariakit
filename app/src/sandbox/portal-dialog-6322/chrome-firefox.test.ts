import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6322
test("typing into a dialog with an inline portalRef keeps focus and value", async () => {
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Profile" }))
    .toBeVisible();

  await page.getByRole("textbox", { name: "Name" }).click();
  await userEvent.keyboard("hello");

  // Before the fix, the first keystroke re-renders the parent, the new inline
  // portalRef identity recreates the portal node, and the remounted dialog
  // moves focus to the Close button, so only "h" lands in the field.
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveValue("hello");
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveFocus();
});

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
