import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { countAnimations, getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("closes the dialog when the form is sent", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  const field = dialog.getByRole("textbox", { name: "Email address" });
  await expect.element(field).toHaveFocus();
  await field.fill("kenji@example.com");
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

// The cover frame takes the padding of the dialog, so its buttons line up with
// the field, and it reaches the bottom edge of the dialog. It stops inside the
// 1px edge of the dialog, so both can differ by that pixel.
test("puts the footer on the bottom edge of the dialog", async () => {
  await page.getByRole("button", { name: "Invite people" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  // The dialog scales in, so the boxes move until it ends.
  await expect.poll(() => countAnimations(dialog)).toBe(0);
  const field = dialog.getByRole("textbox", { name: "Email address" });
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  const footer = cancel.element().parentElement;
  if (!footer) throw new Error("Missing dialog footer");
  await expect
    .poll(() => {
      const dialogBox = getBox(dialog);
      const footerBox = footer.getBoundingClientRect();
      return Math.abs(dialogBox.bottom - footerBox.bottom);
    })
    .toBeLessThanOrEqual(1);
  const fieldBox = getBox(field);
  const cancelBox = getBox(cancel);
  expect(Math.abs(cancelBox.x - fieldBox.x)).toBeLessThanOrEqual(1);
});

test("closes the dialog from Cancel", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});
