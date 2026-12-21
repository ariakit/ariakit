import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("starts on Cancel and stays open on a click outside", async () => {
  await page.getByRole("button", { name: "Delete project" }).click();
  const dialog = page.getByRole("alertdialog", {
    name: "Delete “Website redesign”?",
  });
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  // The alert dialog stays open; its exit transition would keep it visible.
  await expect.element(dialog).toHaveAttribute("data-open");
});

test("deletes the project and keeps focus on the disabled button", async () => {
  const disclosure = page.getByRole("button", { name: "Delete project" });
  await disclosure.click();
  const dialog = page.getByRole("alertdialog", {
    name: "Delete “Website redesign”?",
  });
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Website redesign was deleted");
  await expect.element(disclosure).toHaveAttribute("aria-disabled", "true");
  await expect.element(disclosure).toHaveFocus();
});

test("starts on Cancel and closes on Escape without deleting", async () => {
  const disclosure = page.getByRole("button", { name: "Delete project" });
  await disclosure.click();
  const dialog = page.getByRole("alertdialog", {
    name: "Delete “Website redesign”?",
  });
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
  await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
});
