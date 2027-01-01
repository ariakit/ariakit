import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes the settings while the menu stays open", async () => {
  const button = page.getByRole("button", { name: "View" });
  const menu = page.getByRole("menu", { name: "View" });
  const newest = menu.getByRole("menuitemradio", { name: "Newest" });
  const oldest = menu.getByRole("menuitemradio", { name: "Oldest" });
  const open = menu.getByRole("menuitemcheckbox", { name: "Open" });
  const closed = menu.getByRole("menuitemcheckbox", { name: "Closed" });
  await button.click();
  await expect.element(menu.getByRole("group")).toHaveLength(2);
  await expect.element(newest).toBeChecked();
  await expect.element(open).toBeChecked();
  await oldest.click();
  await closed.click();
  await expect.element(oldest).toBeChecked();
  await expect.element(newest).not.toBeChecked();
  await expect.element(open).toBeChecked();
  await expect.element(closed).toBeChecked();
  await expect.element(menu).toHaveAttribute("data-open");
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(oldest).toBeChecked();
  await expect.element(closed).toBeChecked();
});
