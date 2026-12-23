import { expect, test } from "vitest";
import { page } from "vitest/browser";

function checkbox(name: string) {
  return page.getByRole("checkbox", { name });
}

async function expectOrder(...names: string[]) {
  await expect
    .element(page.getByText(/^Order:/))
    .toHaveTextContent(`Order: ${names.join(", ")}`);
  for (const name of ["Basil", "Garlic", "Olives", "Surprise me"]) {
    if (names.includes(name)) {
      await expect.element(checkbox(name)).toBeChecked();
    } else {
      await expect.element(checkbox(name)).not.toBeChecked();
    }
  }
}

test("toggles the values that checkboxes with the same name share", async () => {
  await expectOrder("Basil");
  await checkbox("Olives").click();
  await expectOrder("Basil", "Olives");
  await checkbox("Basil").click();
  await expectOrder("Olives");
});

test("follows the form when its value changes from outside", async () => {
  await page.getByRole("button", { name: "Use the special" }).click();
  await expectOrder("Garlic", "Olives");
  await page.getByRole("button", { name: "Reset" }).click();
  await expectOrder("Basil");
});

test("restores the checked state when controlled values reject the change", async () => {
  await checkbox("Fries").click();
  await expect.element(checkbox("Fries")).toBeChecked();

  await checkbox("Bread").click();
  await expect.element(checkbox("Bread")).not.toBeChecked();
  await expect.element(checkbox("Salad")).toBeChecked();
  await expect.element(checkbox("Fries")).toBeChecked();
});

test("adds all the values when an event handler clicks several checkboxes", async () => {
  await page.getByRole("button", { name: "Add all the toppings" }).click();
  await expectOrder("Basil", "Garlic", "Olives");
});

test("keeps the change that onChange makes to the other values", async () => {
  await checkbox("Surprise me").click();
  await expectOrder("Surprise me");
});
