import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/9336
test("list in a portal takes several values", async () => {
  await page.getByRole("combobox", { name: "Toppings" }).click();
  const list = page.getByRole("listbox", { name: "Toppings" });
  await expect.element(list).toBeVisible();
  await expect.element(list).toHaveAttribute("aria-multiselectable", "true");
});

// https://github.com/ariakit/ariakit/issues/9336
test("modal list takes several values each time that it opens", async () => {
  const combobox = page.getByRole("combobox", { name: "Sides" });
  const list = page.getByRole("listbox", { name: "Sides" });
  await combobox.click();
  await expect.element(list).toBeVisible();
  await expect.element(list).toHaveAttribute("aria-multiselectable", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(list).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(list).toBeVisible();
  await expect.element(list).toHaveAttribute("aria-multiselectable", "true");
});

// https://github.com/ariakit/ariakit/issues/9336
test("list in a portal reads the role of the rendered element", async () => {
  await page.getByRole("combobox", { name: "Files" }).click();
  const tree = page.getByRole("tree", { name: "Files" });
  await expect.element(tree).toBeVisible();
  await expect.element(tree.getByRole("treeitem")).toHaveLength(4);
  await expect.element(tree).toHaveAttribute("aria-multiselectable", "true");
});
