import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  getMenuAccessibility,
  isDismissExposed,
} from "#app/test-utils/browser/accessibility.ts";

test("show context menu and hide it with escape", async () => {
  const menu = page.getByRole("menu");

  await expect.element(menu).not.toBeInTheDocument();
  await page
    .getByText(/^Right click here/)
    .click({ button: "right", position: { x: 4, y: 4 } });
  await expect.element(menu).toHaveFocus();
  await expect.element(menu).toBeVisible();
  // The modal menu covers the original target. Right-click inside the menu.
  await menu.click({ button: "right" });
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
});

test("show context menu and hide it by clicking outside", async () => {
  await page
    .getByText(/^Right click here/)
    .click({ button: "right", position: { x: 4, y: 4 } });
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
});

// The dialog names the focused control as a fallback disclosure, but a captured
// control can't be assumed to close the menu, so it doesn't join the modal
// context.
// https://github.com/ariakit/ariakit/issues/4270
// https://github.com/ariakit/ariakit/issues/7310
test("context menu keeps a dismiss button outside the menu", async () => {
  const menu = page.getByRole("menu");

  await page.getByRole("button", { name: "Open menu" }).click();
  await expect.element(menu).toBeVisible();
  const dismiss = page.getByRole("button", { name: "Dismiss popup" });
  await expect.element(dismiss).toBeVisible();
  // The ARIA menu pattern doesn't allow a `button` among the menu's owned
  // elements, so the dismiss button renders next to the menu instead.
  await expect.element(menu).not.toContainElement(dismiss);
  await expect.element(menu.getByRole("button")).toHaveLength(0);
  await expect.poll(getMenuAccessibility).toMatchObject({
    childRoles: [
      "menuitem",
      "menuitem",
      "menuitem",
      "separator",
      "menuitem",
      "menuitem",
    ],
  });
  // The dismiss button must remain accessible while the modal menu is open.
  await expect.poll(isDismissExposed).toBe(true);
  // The captured control doesn't join the modal context either.
  await expect
    .poll(() =>
      page
        .getByRole("button", { name: "Open menu", includeHidden: true })
        .element()
        .closest("[inert]"),
    )
    .not.toBeNull();
});

test("navigate through context menu with keyboard", async () => {
  const backItem = page.getByRole("menuitem", { name: "Back" });

  await page
    .getByText(/^Right click here/)
    .click({ button: "right", position: { x: 4, y: 4 } });
  await expect.element(page.getByRole("menu")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(backItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Reload" }))
    .toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(backItem).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("menuitem", { name: "Inspect" }))
    .toHaveFocus();
});
