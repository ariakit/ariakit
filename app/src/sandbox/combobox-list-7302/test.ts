import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7302
test("nested tree list owns the popup role", async () => {
  const combobox = page.getByRole("combobox", { name: "Go to file" });
  await combobox.click();

  const popover = page.getByRole("dialog", { name: "Go to file results" });
  await expect.element(popover).toBeVisible();
  const initialPopover = popover.element();
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "dialog");

  const tree = page.getByRole("tree", { name: "Files" });
  await expect.element(popover).toContainElement(tree.element());
  await expect.element(tree.getByRole("treeitem")).toHaveLength(4);
  await expect
    .element(popover.getByRole("status"))
    .toHaveTextContent("4 of 4 files");

  // The nested list re-renders on every keystroke, so the popup role must
  // survive both a filtered and an empty result set.
  await userEvent.keyboard("app");
  expect(popover.element()).toBe(initialPopover);
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "dialog");
  await expect
    .element(popover.getByRole("status"))
    .toHaveTextContent("1 of 4 files");
  await expect.element(tree.getByRole("treeitem")).toHaveLength(1);
  await expect
    .element(tree.getByRole("treeitem", { name: "app.tsx" }))
    .toBeVisible();

  await userEvent.keyboard("zzz");
  expect(popover.element()).toBe(initialPopover);
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "dialog");
  await expect
    .element(popover.getByRole("status"))
    .toHaveTextContent("0 of 4 files");
  await expect.element(tree.getByRole("treeitem")).toHaveLength(0);
});

// https://github.com/ariakit/ariakit/issues/7302
test("nested menu list owns the popup role", async () => {
  const combobox = page.getByRole("combobox", { name: "Run command" });
  await combobox.click();

  const popover = page.getByRole("dialog", { name: "Command results" });
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "dialog");

  const menu = page.getByRole("menu", { name: "Commands" });
  await expect.element(popover).toContainElement(menu.element());
  await expect.element(menu.getByRole("menuitem")).toHaveLength(3);
});

// https://github.com/ariakit/ariakit/issues/7302
test("unrelated listbox does not take the popup role", async () => {
  const combobox = page.getByRole("combobox", { name: "Search fruits" });
  await combobox.click();

  const popover = page.getByRole("listbox", { name: "Fruit results" });
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "listbox");
  await expect
    .element(popover)
    .toContainElement(page.getByRole("option", { name: "Apple" }).element());
  await expect
    .element(popover)
    .toContainElement(
      page.getByRole("listbox", { name: "Recently used" }).element(),
    );
});

// https://github.com/ariakit/ariakit/issues/7302
test("popover sharing an element with a list keeps the popup role", async () => {
  const combobox = page.getByRole("combobox", { name: "Search tags" });
  await combobox.click();

  const popover = page.getByRole("listbox", { name: "Tag results" });
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "listbox");
  await expect
    .element(popover)
    .toContainElement(page.getByRole("option", { name: "Design" }).element());
});

// https://github.com/ariakit/ariakit/issues/7302
test("nested list owns the popup role on a shared element", async () => {
  const combobox = page.getByRole("combobox", { name: "Search issues" });
  await combobox.click();

  const popover = page.getByRole("dialog", { name: "Issue results" });
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "dialog");

  const list = page.getByRole("listbox", { name: "Issues" });
  await expect.element(popover).toContainElement(list.element());
  await expect
    .element(list)
    .toContainElement(
      page.getByRole("option", { name: "Bug report" }).element(),
    );
});

// https://github.com/ariakit/ariakit/issues/7302
// https://github.com/ariakit/ariakit/pull/7304#discussion_r3884213906
test("portaled list for the same store does not take the popup role", async () => {
  const combobox = page.getByRole("combobox", { name: "Search docs" });
  await combobox.click();

  const popover = page.getByRole("listbox", { name: "Doc results" });
  await expect.element(combobox).toHaveAttribute("aria-haspopup", "listbox");
  await expect
    .element(popover)
    .toContainElement(
      page.getByRole("option", { name: "Getting started" }).element(),
    );

  // The pinned list reaches this store through context, but it renders outside
  // the popup, so it must not take the popup role from it.
  const pinned = page.getByRole("listbox", { name: "Pinned docs" });
  await expect.element(popover).not.toContainElement(pinned.element());
  await expect
    .element(pinned)
    .toContainElement(
      page.getByRole("option", { name: "Changelog" }).element(),
    );
});
