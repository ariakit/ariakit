import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("moves across items that changed while the menu was closed", async () => {
  const button = page.getByRole("button", { name: "Recent files" });
  const menu = page.getByRole("menu", { name: "Recent files" });
  await button.click();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Open another file" }).click();
  await button.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu.getByRole("menuitem")).toHaveLength(2);
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Agenda" }))
    .toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("menuitem", { name: "Budget" }))
    .toHaveFocus();
});

test("moves to items whose element changed while the menu was closed", async () => {
  const button = page.getByRole("button", { name: "Export" });
  const menu = page.getByRole("menu", { name: "Export" });
  const download = page.getByRole("menuitem", {
    name: "Download",
    includeHidden: true,
  });
  await button.click();
  await page.getByRole("menuitem", { name: "Create file" }).click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(download).toHaveAttribute("href");
  await button.click();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(download).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Share" }))
    .toHaveFocus();
});

async function showLanguages(label: string) {
  await page
    .getByRole("menu", { name: label })
    .getByRole("menuitem", { name: "Language" })
    .click();
  const list = page.getByRole("menu", { name: `${label} language` });
  await expect
    .element(list.getByRole("menuitem", { name: "Back" }))
    .toHaveFocus();
  return list;
}

test("doesn't move to the items of a hidden list in an open menu", async () => {
  await page.getByRole("button", { name: "Account" }).click();
  const list = await showLanguages("Account");
  await userEvent.keyboard("{ArrowUp}{ArrowDown}");
  await expect
    .element(list.getByRole("menuitem", { name: "English" }))
    .toHaveFocus();
});

test("doesn't move to the items of a hidden list outside a popup", async () => {
  const list = await showLanguages("Panel");
  await userEvent.keyboard("{ArrowUp}{ArrowDown}");
  await expect
    .element(list.getByRole("menuitem", { name: "English" }))
    .toHaveFocus();
});
