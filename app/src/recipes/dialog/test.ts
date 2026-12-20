import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("moves focus to the field and back to its disclosure on Escape", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog)
    .toHaveAccessibleDescription(/People you invite can see every project/);
  await expect
    .element(dialog.getByRole("textbox", { name: "Email address" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes the dialog from its close button", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  await dialog.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes the dialog when the form is sent", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  await dialog
    .getByRole("textbox", { name: "Email address" })
    .fill("kenji@example.com");
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes the dialog on a click outside", async () => {
  await page.getByRole("button", { name: "Invite people" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  await expect.element(dialog).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(dialog).not.toBeInTheDocument();
});

// The close button is first in the DOM, but focus starts on the field. Tab
// moves to the actions, and Shift+Tab from the field moves to the close button.
test("moves focus between the field, the actions, and the close button", async () => {
  await page.getByRole("button", { name: "Invite people" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  const field = dialog.getByRole("textbox", { name: "Email address" });
  await expect.element(field).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(dialog.getByRole("button", { name: "Send invite" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await userEvent.tab({ shift: true });
  await expect.element(field).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect
    .element(dialog.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
});

// The close button moves into its own padding, so its hover surface is as far
// from the top edge as from the end edge, in the corner of the dialog.
test("keeps the close button on the corner inset", async () => {
  await page.getByRole("button", { name: "Invite people" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  const close = dialog.getByRole("button", { name: "Dismiss popup" });
  await expect.element(close).toBeVisible();
  await expect
    .poll(() => {
      const dialogBox = getBox(dialog);
      const closeBox = getBox(close);

      const end = dialogBox.right - closeBox.right;
      const top = closeBox.y - dialogBox.y;
      return Math.abs(end - top) <= 1 && top < 12;
    })
    .toBe(true);
});
