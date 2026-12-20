import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("closes the dialog when the form is sent", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite to Acme" });
  await expect
    .element(dialog)
    .toHaveAccessibleDescription(/People you invite can see every project/);
  const field = dialog.getByRole("textbox", { name: "Email address" });
  await expect.element(field).toHaveFocus();
  await field.fill("kenji@example.com");
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});
