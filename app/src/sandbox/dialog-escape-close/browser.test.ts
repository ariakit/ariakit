import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7726
test("Escape closes the Combobox popover before a Dialog outside its tree when a Dialog in a shadow root has the same id", async () => {
  const memoDialog = page.getByRole("dialog", { name: "Memo" });
  const shadowMemoDialog = page.getByRole("dialog", { name: "Shadow memo" });
  const combobox = page.getByRole("combobox", { name: "Cheese" });

  await page.getByRole("button", { name: "Open memo" }).click();
  await expect.element(memoDialog).toBeVisible();
  // The dialog in the shadow root opens before the listbox and ignores Escape,
  // so it stays open.
  await page.getByRole("button", { name: "Open shadow memo" }).click();
  await expect.element(shadowMemoDialog).toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("listbox", { name: "Cheese" }))
    .not.toBeInTheDocument();
  await expect.element(memoDialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup in its root again, so the next Escape
  // closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(memoDialog).not.toBeInTheDocument();
  await expect.element(shadowMemoDialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7726
test("Escape closes the Popover before a Dialog in a shadow root when the popover renders in the document", async () => {
  const shadowOrderDialog = page.getByRole("dialog", { name: "Shadow order" });
  const crustButton = page.getByRole("button", { name: "Crust" });
  const crustDialog = page.getByRole("dialog", { name: "Crust" });

  await page.getByRole("button", { name: "Open shadow order" }).click();
  await expect.element(shadowOrderDialog).toBeVisible();
  await crustButton.click();
  await expect.element(crustDialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(crustDialog).not.toBeInTheDocument();
  await expect.element(shadowOrderDialog).toBeVisible();
  // Focus in a shadow tree appears on its host in document.activeElement.
  await expect.poll(() => crustButton.element().matches(":focus")).toBe(true);
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(shadowOrderDialog).not.toBeInTheDocument();
});
