import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes the checked status with the keyboard", async () => {
  const button = page.getByRole("button", { name: "Set status" });
  const menu = page.getByRole("menu", { name: "Set status" });
  const available = page.getByRole("menuitemradio", { name: "Available" });
  const busy = page.getByRole("menuitemradio", { name: "Busy" });

  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(menu).toBeVisible();
  await expect.element(available).toHaveFocus();
  await expect.element(available).toHaveAttribute("aria-checked", "true");

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(busy).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(busy).toHaveAttribute("aria-checked", "true");
  await expect.element(available).toHaveAttribute("aria-checked", "false");

  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  await button.click();
  await expect.element(busy).toHaveAttribute("aria-checked", "true");
});
