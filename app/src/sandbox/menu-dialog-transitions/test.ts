import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function getMenuButton(count?: number) {
  const name = count === undefined ? /^Add to list/ : `Add to list ${count}`;
  return page.getByRole("button", { name });
}

test("interact with menu", async () => {
  const menu = page.getByRole("menu", { name: "Lists", exact: false });

  await getMenuButton().click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(page.getByRole("menuitem", { name: "Create list" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(menu).not.toHaveFocus();
  await expect.element(getMenuButton()).toHaveFocus();
  await userEvent.tab();
  await expect.element(menu).toHaveFocus();
  await expect.element(getMenuButton()).not.toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Dismiss popup" }))
    .toHaveFocus();
});

test("show/hide create list dialog", async () => {
  const menu = page.getByRole("menu", { name: "Lists", exact: false });
  const dialog = page.getByRole("dialog", { name: "Create list" });

  getMenuButton().element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.keyboard("cr");
  await expect
    .element(page.getByRole("menuitem", { name: "Create list" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(getMenuButton()).toHaveFocus();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("create list", async () => {
  const menu = page.getByRole("menu", { name: "Lists", exact: false });
  const item = page.getByRole("menuitem", { name: "Create list" });
  const input = page.getByRole("textbox", { name: "List name", exact: false });
  const text = page.getByText("Please fill", { exact: false });

  await getMenuButton(1).click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await userEvent.keyboard("{PageDown}");
  await expect.element(item).toHaveFocus();
  await item.click();
  await input.click();
  await userEvent.keyboard("{Enter}");
  // Wait for the submission to complete.
  await expect
    .element(page.getByRole("button", { name: "Create" }))
    .not.toHaveAttribute("aria-disabled");
  await expect.element(text).toBeVisible();
  await userEvent.keyboard("F");
  await expect.element(text).not.toBeInTheDocument();
  await userEvent.keyboard("avorites");
  await expect.element(input).toHaveValue("Favorites");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("dialog", { name: "Create list" }))
    .not.toBeInTheDocument();
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Favorites" }))
    .toHaveFocus();
  await expect.element(getMenuButton(2)).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(getMenuButton(1)).toBeVisible();
});

test("repeatedly showing/hiding manage lists dialog", async () => {
  const dialog = page.getByRole("dialog", { name: "Manage lists" });

  await getMenuButton().click();
  await expect
    .element(page.getByRole("menu", { name: "Lists", exact: false }))
    .toBeVisible();
  await page.getByRole("menuitem", { name: "Create list" }).click();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  for (let i = 0; i < 10; i++) {
    await expect
      .element(page.getByRole("button", { name: "Manage lists" }))
      .toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog).toBeVisible();
    await expect
      .element(dialog.getByRole("button", { name: "Dismiss popup" }))
      .toHaveFocus();
    await userEvent.keyboard("{Enter}");
  }
});

test("repeatedly showing/hiding information dialog", async () => {
  const dialog = page.getByRole("dialog", { name: "More information" });

  await getMenuButton().click();
  await expect
    .element(page.getByRole("menu", { name: "Lists", exact: false }))
    .toBeVisible();
  await page.getByRole("menuitem", { name: "Create list" }).click();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  for (let i = 0; i < 10; i++) {
    await expect
      .element(page.getByRole("button", { name: "More information" }))
      .toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog).toBeVisible();
    await expect
      .element(dialog.getByRole("button", { name: "Dismiss popup" }))
      .toHaveFocus();
    await userEvent.keyboard("{Enter}");
  }
});

test("keeps focus on the menu button when the pointer moves over the closing menu", async () => {
  const listsMenu = page.getByRole("menu", { name: "Lists", exact: false });

  await getMenuButton().click();
  await expect.element(listsMenu).toHaveAttribute("data-enter");
  // A hand keeps moving after the click that closes the menu. The move must
  // come before the menu becomes inert with its leave state, after the first
  // paint of the close, so the close and the move run in the same task. A menu
  // item moves focus into the menu on mouse move.
  const menu = listsMenu.element();
  const dismiss = menu.querySelector("[data-dialog-dismiss]");
  const item = menu.querySelector("[role=menuitemcheckbox]");
  if (!(dismiss instanceof HTMLElement) || !item) {
    throw new Error("Missing menu controls.");
  }
  // React commits the close in a microtask after the click. The observer runs
  // after that commit and its layout effects, before any frame.
  const closed = new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(menu, { attributeFilter: ["data-open"] });
  });
  dismiss.click();
  await closed;
  const init = { bubbles: true, composed: true, movementX: 1 };
  item.dispatchEvent(new PointerEvent("pointermove", init));
  item.dispatchEvent(new MouseEvent("mousemove", init));
  await expect.element(listsMenu).not.toBeInTheDocument();
  await expect.element(getMenuButton()).toHaveFocus();
});
