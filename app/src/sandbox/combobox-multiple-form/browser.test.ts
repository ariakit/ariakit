import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const input = page.getByRole("combobox", { name: "Drinks" });
const list = page.getByRole("listbox", { name: "Choose drinks" });
const done = page.getByRole("button", { name: "Done" });

test("clears the draft and dismisses the list without replacing the input", async () => {
  const original = input.element();
  const clear = page.getByRole("button", { name: "Clear input" });
  await expect.element(clear).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Show popup" }).click();
  await expect.element(list).toBeVisible();
  await expect
    .element(input)
    .toHaveAttribute("aria-controls", list.element().id);
  await userEvent.keyboard("te");
  await expect
    .element(page.getByRole("status", { name: "Search" }))
    .toHaveTextContent("te");
  await clear.click();
  await expect.element(input).toHaveValue("");
  await expect.element(clear).not.toBeInTheDocument();
  await done.click();
  await expect
    .element(page.getByRole("listbox", { includeHidden: true }))
    .toHaveLength(0);
  expect(input.element()).toBe(original);
});

test("submits each checked drink and excludes the search draft", async () => {
  const tea = page.getByRole("option", { name: "Tea" });
  const water = page.getByRole("option", { name: "Water" });
  const order = page.getByRole("button", { name: "Order" });
  const result = page.getByRole("status", { name: "Order" });
  await input.click();
  await expect.element(list).toHaveAttribute("aria-multiselectable", "true");
  await expect.element(tea).toMatchTextContent("✓");
  await water.click();
  await userEvent.type(input, "wa");
  await done.click();
  await expect.element(input).toHaveValue("wa");
  await order.click();
  await expect.element(result).toHaveTextContent("Tea, Water");

  await input.click();
  await tea.click();
  await expect.element(tea).not.toMatchTextContent("✓");
  await water.click();
  await expect
    .element(page.getByRole("status", { name: "Selected" }))
    .toHaveTextContent("None");
  await done.click();
  await order.click();
  await expect.element(result).toHaveTextContent("Nothing ordered");
});
