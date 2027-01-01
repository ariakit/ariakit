import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("closes when the form is sent", async () => {
  const button = page.getByRole("button", { name: "Rename" });
  const popover = page.getByRole("dialog", { name: "Rename file" });
  await button.click();
  await expect
    .element(popover.getByRole("textbox", { name: "Name" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
