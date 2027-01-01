import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("selects several items while the list stays open", async () => {
  const select = page.getByRole("combobox", { name: "Favorite food" });
  const listbox = page.getByRole("listbox", { name: "Favorite food" });
  const apple = page.getByRole("option", { name: "Apple" });
  const bread = page.getByRole("option", { name: "Bread" });
  const cake = page.getByRole("option", { name: "Cake" });
  await expect.element(select).toHaveTextContent("2 selected");
  await select.click();
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await bread.click();
  await expect.element(bread).toHaveAttribute("aria-selected", "true");
  await expect.element(select).toHaveTextContent("3 selected");
  await expect.element(listbox).toHaveAttribute("data-open");
  await apple.click();
  await cake.click();
  await expect.element(select).toHaveTextContent("Bread");
});
