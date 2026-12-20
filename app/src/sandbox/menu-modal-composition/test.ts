import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function expectParentMenu(menu: Locator, hideOnClick: boolean) {
  if (hideOnClick) {
    await expect.element(menu).not.toBeInTheDocument();
  } else {
    await expect.element(menu).toBeVisible();
  }
}

type PopupRole = "dialog" | "menu" | "tooltip";

function getButton(name: string) {
  return page.getByRole("button", { name });
}

function getMenuItem(name: string) {
  return page.getByRole("menuitem", { name });
}

function getPopup(role: PopupRole, name?: string) {
  return page.getByRole(role, { includeHidden: true, name, exact: !!name });
}

function getAccessiblePopup(role: PopupRole, name?: string) {
  return page.getByRole(role, { name });
}

function getModal() {
  return getPopup("dialog", "Modal");
}
function getAccessibleModal() {
  return getAccessiblePopup("dialog", "Modal");
}

function getTooltip(name?: string) {
  return getPopup("tooltip", name);
}
function getAccessibleTooltip(name?: string) {
  return getAccessiblePopup("tooltip", name);
}

function getMenu(name?: string) {
  return getPopup("menu", name);
}
function getAccessibleMenu(name?: string) {
  return getAccessiblePopup("menu", name);
}

test("keeps the modal open when Escape closes a menu from its disclosure", async () => {
  await getButton("Options").click();
  await getMenuItem("Nested").click();
  await expect.element(getAccessibleModal()).toBeVisible();

  const disclosure = getButton("Menu");
  await disclosure.click();
  await expect.element(getAccessibleMenu("Menu")).toBeVisible();

  disclosure.element().focus();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Escape}");

  await expect.element(getMenu("Menu")).not.toBeInTheDocument();
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(getAccessibleModal()).toBeVisible();
});

for (const menuitem of [
  "Nested",
  "Sibling",
  "Sibling (hideOnClick)",
  "Slot",
  "Slot - Nested",
  "Slot - Sibling",
  "Slot - Sibling (hideOnClick)",
  "Slot (bubblesVirtually)",
  "Slot (bubblesVirtually) - Nested",
  "Slot (bubblesVirtually) - Sibling",
  "Slot (bubblesVirtually) - Sibling (hideOnClick)",
]) {
  const hideOnClick = menuitem.includes("(hideOnClick)");

  test(`interact with modal by clicking on the ${menuitem} menu item with a mouse`, async () => {
    await getButton("Options").click();
    await expect.element(getAccessibleMenu("Options")).toBeVisible();

    await getMenuItem(menuitem).click();
    await expect.element(getModal()).toBeVisible();
    await expect.element(getModal()).toHaveFocus();
    await expect.element(getAccessibleMenu("Options")).not.toBeInTheDocument();
    await expectParentMenu(getMenu("Options"), hideOnClick);

    await getButton("Close").hover();
    await expect.element(getTooltip("Close")).toBeVisible();

    await getButton("Menu").hover();
    await expect.element(getAccessibleTooltip("Menu")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(getTooltip("Menu")).not.toBeInTheDocument();
    await expect.element(getModal()).toBeVisible();

    await getButton("Menu").click();
    await expect.element(getAccessibleMenu("Menu")).toBeVisible();
    await expect.element(getMenu("Menu")).toHaveFocus();

    await getMenuItem("Item 3").hover();
    await expect.element(getAccessibleMenu("Item 3")).toBeVisible();

    await getMenuItem("Item 3.3").hover();
    await expect.element(getMenu("Item 3")).toHaveFocus();

    await getModal().click();
    await expect.element(getAccessibleModal()).toBeVisible();
    await expect.element(getMenu("Menu")).not.toBeInTheDocument();

    await userEvent.pointer({ coords: { x: 10, y: 10 }, keys: "[MouseLeft]" });
    await expect.element(getModal()).not.toBeInTheDocument();
    await expectParentMenu(getAccessibleMenu("Options"), hideOnClick);

    if (hideOnClick) return;

    await expect.element(getMenuItem(menuitem)).toHaveFocus();

    await userEvent.pointer({ coords: { x: 10, y: 10 }, keys: "[MouseLeft]" });
    await expect.element(getMenu("Options")).not.toBeInTheDocument();
    await expect.element(getButton("Options")).not.toHaveFocus();
  });

  test(`interact with modal by clicking on the ${menuitem} menu item with the keyboard`, async () => {
    getButton("Options").element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(getAccessibleMenu("Options")).toBeVisible();

    getMenuItem(menuitem).element().focus();
    await userEvent.keyboard(" ");
    await expect.element(getModal()).toBeVisible();
    await expect.element(getModal()).toHaveFocus();
    await expect.element(getAccessibleMenu("Options")).not.toBeInTheDocument();
    await expectParentMenu(getMenu("Options"), hideOnClick);

    await userEvent.tab();
    await expect.element(getTooltip("Close")).toBeVisible();

    await userEvent.tab();
    await expect.element(getAccessibleTooltip("Menu")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(getTooltip("Menu")).not.toBeInTheDocument();
    await expect.element(getModal()).toBeVisible();

    await userEvent.keyboard("{Enter}");
    await expect.element(getAccessibleMenu("Menu")).toBeVisible();
    await expect.element(getMenuItem("Item 1")).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(getMenuItem("Item 3.1")).toHaveFocus();

    await userEvent.keyboard("{End}");
    await expect.element(getMenuItem("Item 3.3")).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await expect.element(getAccessibleModal()).toBeVisible();
    await expect.element(getButton("Menu")).toHaveFocus();
    await expect.element(getMenu("Menu")).not.toBeInTheDocument();
    await expect.element(getAccessibleTooltip("Menu")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(getTooltip("Menu")).not.toBeInTheDocument();
    await expect.element(getButton("Menu")).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await expect.element(getModal()).not.toBeInTheDocument();
    await expectParentMenu(getAccessibleMenu("Options"), hideOnClick);

    if (hideOnClick) return;

    await expect.element(getMenuItem(menuitem)).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await expect.element(getMenu("Options")).not.toBeInTheDocument();
    await expect.element(getButton("Options")).toHaveFocus();
  });
}

for (const prefix of [
  // prefixes
  "",
  "Slot - ",
  "Slot (bubblesVirtually) - ",
]) {
  const submenu = `${prefix}Submenu`;
  for (const suffix of [
    "Nested",
    "Sibling",
    "Sibling (hideOnClick)",
    "Submenu",
  ]) {
    const menuitem = `${prefix}${suffix}`;
    const hideOnClick = menuitem.includes("(hideOnClick)");

    test(`interact with modal by clicking on the ${menuitem} menu item`, async () => {
      await getButton("Options").click();
      getMenuItem(submenu)
        .element()
        .scrollIntoView({ block: "nearest", inline: "nearest" });
      await getMenuItem(submenu).hover();
      await expect.element(getMenu("Options")).toBeVisible();
      await expect.element(getAccessibleMenu(submenu)).toBeVisible();

      await getMenu(submenu).getByRole("menuitem", { name: menuitem }).click();
      await expect.element(getModal()).toBeVisible();
      await expect.element(getModal()).toHaveFocus();
      await expect
        .element(getAccessibleMenu("Options"))
        .not.toBeInTheDocument();
      await expectParentMenu(getMenu("Options"), hideOnClick);
      await expect.element(getAccessibleMenu(submenu)).not.toBeInTheDocument();
      await expectParentMenu(getMenu(submenu), hideOnClick);

      await userEvent.tab();
      await expect.element(getTooltip("Close")).toBeVisible();

      await userEvent.tab();
      await expect.element(getAccessibleTooltip("Menu")).toBeVisible();

      await userEvent.keyboard("{Enter}");
      await expect.element(getAccessibleMenu("Menu")).toBeVisible();
      await expect.element(getMenuItem("Item 1")).toHaveFocus();

      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(getMenuItem("Item 3.1")).toHaveFocus();

      await getModal().click();
      await expect.element(getAccessibleModal()).toBeVisible();
      await expect.element(getMenu("Menu")).not.toBeInTheDocument();

      await userEvent.keyboard("{Escape}");
      await expect.element(getModal()).not.toBeInTheDocument();
      await expectParentMenu(getAccessibleMenu("Options"), hideOnClick);
      await expectParentMenu(getAccessibleMenu(submenu), hideOnClick);

      if (hideOnClick) return;

      await userEvent.keyboard("{Escape}");
      await expect.element(getMenu("Options")).not.toBeInTheDocument();
      await expect.element(getButton("Options")).toHaveFocus();
    });
  }
}
