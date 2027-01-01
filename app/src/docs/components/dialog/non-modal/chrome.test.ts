import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("stays open while people use the page", async () => {
  const button = page.getByRole("button", { name: "Show upload" });
  const dialog = page.getByRole("dialog", { name: "Upload in progress" });
  const hide = dialog.getByRole("button", { name: "Hide" });
  await expect.element(dialog).not.toBeInTheDocument();
  await button.click();
  await expect.element(hide).toHaveFocus();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(hide).not.toHaveFocus();
  await expect.element(dialog).toHaveAttribute("data-open");
  await button.click();
  await expect.element(button).toHaveFocus();
  await expect.element(dialog).toHaveAttribute("data-open");
  await hide.click();
  await expect.element(dialog).not.toBeInTheDocument();
});
