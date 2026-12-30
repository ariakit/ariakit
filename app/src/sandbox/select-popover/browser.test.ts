import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("starts on the first enabled item and restores focus on dismissal", async () => {
  const fruit = page.getByRole("combobox", { name: "Fruit", exact: true });
  const list = page.getByRole("listbox", { name: "Choose fruit" });
  await expect.element(fruit).toHaveTextContent("Pear");
  await page.getByText("Fruit", { exact: true }).click();
  await expect.element(fruit).toHaveFocus();
  await fruit.click();
  await expect.element(list).toHaveFocus();
  await expect
    .element(fruit)
    .toHaveAttribute("aria-controls", list.element().id);
  const group = list.getByRole("group", { name: "Orchard" });
  await expect
    .element(group.getByRole("option", { selected: true }))
    .toHaveTextContent("Pear");
  await group.getByRole("option", { name: "Plum", exact: true }).click();
  await expect.element(fruit).toHaveTextContent("Plum");
  await expect.element(fruit).toHaveFocus();
  await fruit.click();
  await list.getByRole("button", { name: "Close" }).click();
  await expect.element(fruit).toHaveAttribute("aria-expanded", "false");
});

test("Escape rolls back a choice made in a nested grid", async () => {
  const position = page.getByRole("combobox", { name: "Position" });
  await position.click();
  const row = page.getByRole("grid").getByRole("row");
  await row.getByRole("gridcell", { name: "Right" }).click();
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(position).toHaveTextContent("Right");
  await userEvent.keyboard("{Escape}");
  await expect.element(position).toHaveAttribute("aria-expanded", "false");
  await expect.element(position).toHaveTextContent("Left");
});

test("the filter keeps its draft independently of the selected value", async () => {
  const fruit = page.getByRole("combobox", { name: "Favorite fruit" });
  const filter = page.getByRole("combobox", { name: "Filter" });
  await fruit.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.type(filter, "pl");
  await expect.element(page.getByRole("option")).toHaveTextContent("Plum");
  await userEvent.keyboard("{Escape}");
  await expect.element(fruit).toHaveAttribute("aria-expanded", "false");
  await expect.element(fruit).toHaveTextContent("Pear");
  await fruit.click();
  await expect.element(filter).toHaveValue("pl");
});

test("submits each topping once, including one without a mounted option", async () => {
  const toppings = page.getByRole("combobox", { name: "Toppings" });
  await expect.element(toppings).toHaveTextContent("Pear, Peach");
  await toppings.click();
  const remove = page.getByRole("option", { name: "Remove pear" });
  await expect.element(remove).toMatchTextContent("✓");
  await remove.click();
  const add = page.getByRole("option", { name: "Add pear" });
  await expect.element(add).toBeVisible();
  await expect.element(add).not.toMatchTextContent("✓");
  await page.getByRole("option", { name: "Plum", exact: true }).click();
  await expect.element(toppings).toHaveAttribute("aria-expanded", "true");
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Order" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Peach, Plum");
});

test("a custom choice replaces the autofill state and submits both toppings", async () => {
  const toppings = page.getByRole("combobox", { name: "Toppings" });
  // Only the browser's autofill field is hidden from assistive technology.
  const native = page.getByCss("select[name=topping][multiple]");
  await native.selectOptions(["Plum"]);
  await expect.element(toppings).toHaveTextContent("Plum");
  await expect.element(toppings).toHaveAttribute("data-autofill");
  await toppings.click();
  await page.getByRole("option", { name: "Add pear" }).click();
  await expect.element(toppings).not.toHaveAttribute("data-autofill");
  await expect.element(toppings).toHaveTextContent("Plum, Pear");
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Order" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Pear, Plum");
});
