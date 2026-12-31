import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// The select has no list element to read the role from, so the select items
// must not replace the role of the combobox items with a default.
test("keeps the item role of a tree in a select with a search field", async () => {
  await page.getByRole("combobox", { name: "Category" }).click();
  const tree = page.getByRole("tree", { name: "Category tree" });
  await expect
    .element(tree.getByRole("treeitem", { name: "Fruits" }))
    .toBeVisible();
});

// The popover has the dialog role while there's a list inside it.
test("sets the item role when a select popover becomes the list again", async () => {
  await page.getByRole("combobox", { name: "City" }).click();
  await page.getByRole("button", { name: "Show all cities" }).click();
  const list = page.getByRole("listbox", { name: "Cities" });
  await expect
    .element(list.getByRole("option", { name: "Tokyo" }))
    .toBeVisible();
});

test("uses the list role from the render function for the items", async () => {
  const tree = page.getByRole("tree", { name: "Folders" });
  await expect
    .element(tree.getByRole("treeitem", { name: "Archive" }))
    .toBeVisible();
});

// The dialog looks for a tabbable element before the store has the items.
test("focuses the first item when a dialog opens with a toolbar", async () => {
  await page.getByRole("button", { name: "Write a note" }).click();
  const note = page.getByRole("dialog", { name: "Note" });
  await expect
    .element(note.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
});

// The search field comes after the list. React finds the first option before
// the store has the items. Solid resolves focus after registration.
test("activates the first result when a dialog opens with a list", async () => {
  await page.getByRole("button", { name: "Find a fruit" }).click();
  const search = page.getByRole("combobox", { name: "Search fruits" });
  await expect.element(search).toHaveFocus();
  const option = page
    .getByRole("listbox", { name: "Results" })
    .getByRole("option", { name: "Apple" });
  await expect.element(option).toHaveAttribute("data-active-item");
});

// The panel looks for a tabbable element before the store has the items.
test("does not add a tab stop to a panel with a toolbar", async () => {
  await page.getByRole("tab", { name: "Text" }).click();
  await userEvent.tab();
  const panel = page.getByRole("tabpanel", { name: "Text" });
  await expect
    .element(panel.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
});

test("does not keep the row size when a grid stops being a composite element", async () => {
  // The grid reads the screen size while it mounts.
  await page.viewport(400, 720);
  await page.getByRole("button", { name: "Choose a seat" }).click();
  const seat = page.getByRole("gridcell", { name: "1A" });
  await expect.element(seat).toHaveFocus();
  await expect.element(seat).not.toHaveAttribute("aria-setsize");
});
