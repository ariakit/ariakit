import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows a text until an item is selected", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await expect.element(select).toHaveTextContent("Choose a fruit");
  await select.click();
  const selected = page.getByRole("option", { selected: true });
  await expect.element(page.getByRole("option")).toHaveLength(3);
  await expect.element(selected).not.toBeInTheDocument();
  await page.getByRole("option", { name: "Banana" }).click();
  await expect.element(select).toHaveTextContent("Banana");
});
