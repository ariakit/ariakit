import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("labels the row group without exposing a second listbox", async () => {
  await page.getByRole("combobox", { name: "Grouped direction" }).click();
  const grid = page.getByRole("grid", { name: "Grouped directions" });
  const group = grid.getByRole("rowgroup");
  const label = group.getByText("North", { exact: true });
  await expect.element(label).toBeVisible();
  await expect
    .element(group)
    .toHaveAttribute("aria-labelledby", label.element().id);
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});
