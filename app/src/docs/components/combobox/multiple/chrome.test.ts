import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("picks several items while the list stays open", async () => {
  const input = page.getByRole("combobox", { name: "Your favorite fruits" });
  const listbox = page.getByRole("listbox");
  const apple = page.getByRole("option", { name: "Apple" });
  const orange = page.getByRole("option", { name: "Orange" });
  await expect.element(page.getByText("Selected: Apple")).toBeVisible();
  await input.click();
  await userEvent.keyboard("o");
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await orange.click();
  await expect.element(orange).toHaveAttribute("aria-selected", "true");
  await expect.element(listbox).toHaveAttribute("data-open");
  await expect.element(input).toHaveValue("");
  await expect.element(page.getByText("Selected: Apple, Orange")).toBeVisible();
  await apple.click();
  await orange.click();
  await expect.element(page.getByText("Selected: none")).toBeVisible();
});
