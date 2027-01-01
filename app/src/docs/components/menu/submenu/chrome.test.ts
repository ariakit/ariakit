import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const button = page.getByRole("button", { name: "Edit" });
const menu = page.getByRole("menu", { name: "Edit" });
const find = menu.getByRole("menuitem", { name: "Find" });
const submenu = page.getByRole("menu", { name: "Find" });

test("opens and closes the submenu with the arrow keys", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(find).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(submenu.getByRole("menuitem", { name: "Next" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(submenu).not.toBeInTheDocument();
  await expect.element(find).toHaveFocus();
  await expect.element(menu).toHaveAttribute("data-open");
});

test("closes all the menus when an item of the submenu is clicked", async () => {
  await button.click();
  await find.click();
  await submenu.getByRole("menuitem", { name: "Previous" }).click();
  await expect.element(submenu).not.toBeInTheDocument();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
