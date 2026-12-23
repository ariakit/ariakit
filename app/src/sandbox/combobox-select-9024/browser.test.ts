import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function selectOption(form: Locator, field: string, option: string) {
  await form.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option }).click();
}

for (const component of ["ComboboxSelect", "Select"]) {
  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the default values after a reset`, async () => {
    const form = page.getByRole("form", { name: `${component} order` });
    await form.getByRole("button", { name: "Reset" }).click();
    await expect
      .element(form.getByRole("combobox", { name: "Fruit" }))
      .toHaveTextContent("Banana");
    await expect
      .element(form.getByRole("combobox", { name: "Toppings" }))
      .toHaveTextContent("Nuts");
    await form.getByRole("button", { name: "Order" }).click();
    await expect
      .element(form.getByRole("status"))
      .toHaveTextContent("Ordered Banana, Nuts");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the selected values after a reset`, async () => {
    const form = page.getByRole("form", { name: `${component} order` });
    const fruit = form.getByRole("combobox", { name: "Fruit" });
    const toppings = form.getByRole("combobox", { name: "Toppings" });
    await selectOption(form, "Toppings", "Yogurt");
    // A list with multiple selection stays open. Select the fruit last, so that
    // its list closes this one.
    await selectOption(form, "Fruit", "Cherry");
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    await form.getByRole("button", { name: "Reset" }).click();
    await expect.element(fruit).toHaveTextContent("Cherry");
    await expect.element(toppings).toHaveTextContent("Nuts, Yogurt");
    await form.getByRole("button", { name: "Order" }).click();
    await expect
      .element(form.getByRole("status"))
      .toHaveTextContent("Ordered Cherry, Nuts, Yogurt");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the value that onReset sets`, async () => {
    const form = page.getByRole("form", { name: `${component} shipping` });
    const country = form.getByRole("combobox", { name: "Country" });
    await selectOption(form, "Country", "United States");
    await expect.element(country).toHaveTextContent("United States");
    // The select renders again when its list closes, which hides the bug.
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    await form.getByRole("button", { name: "Reset" }).click();
    await expect.element(country).toHaveTextContent("Brazil");
    await form.getByRole("button", { name: "Ship" }).click();
    await expect
      .element(form.getByRole("status"))
      .toHaveTextContent("Shipping to Brazil");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits nothing after deselecting the default value and a reset`, async () => {
    const form = page.getByRole("form", { name: `${component} order` });
    await selectOption(form, "Toppings", "Nuts");
    await expect
      .element(form.getByRole("combobox", { name: "Toppings" }))
      .toHaveTextContent("None");
    // The list stays open over the buttons until Escape.
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    await form.getByRole("button", { name: "Reset" }).click();
    await form.getByRole("button", { name: "Order" }).click();
    await expect
      .element(form.getByRole("status"))
      .toHaveTextContent("Ordered Banana");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the autofilled value after a reset`, async () => {
    const form = page.getByRole("form", { name: `${component} order` });
    const fruit = form.getByRole("combobox", { name: "Fruit" });
    await form.getByCss("select[name=fruit]").selectOptions("Cherry");
    await expect.element(fruit).toHaveTextContent("Cherry");
    await expect.element(fruit).toHaveAttribute("data-autofill");
    await form.getByRole("button", { name: "Reset" }).click();
    await form.getByRole("button", { name: "Order" }).click();
    await expect
      .element(form.getByRole("status"))
      .toHaveTextContent("Ordered Cherry, Nuts");
    await expect.element(fruit).toHaveAttribute("data-autofill");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits a value without an item after a reset, also when its item mounts later`, async () => {
    const section = page.getByRole("region", { name: `${component} delivery` });
    const status = section.getByRole("status");
    await section.getByRole("button", { name: "Reset" }).click();
    await section.getByRole("button", { name: "Deliver" }).click();
    await expect.element(status.getByText("Delivery 1: Noon")).toBeVisible();
    await section.getByRole("button", { name: "Load times" }).click();
    await expect.element(section.getByCss("option")).toHaveLength(4);
    await section.getByRole("button", { name: "Reset" }).click();
    await section.getByRole("button", { name: "Deliver" }).click();
    await expect.element(status.getByText("Delivery 2: Noon")).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits an empty value after two resets in a row`, async () => {
    const section = page.getByRole("region", { name: `${component} delivery` });
    await section.getByRole("button", { name: "Load times" }).click();
    await selectOption(section, "Time", "None");
    await section.getByRole("button", { name: "Reset twice" }).click();
    await section.getByRole("button", { name: "Deliver" }).click();
    await expect
      .element(section.getByRole("status"))
      .toHaveTextContent("Delivery 1: None");
  });

  // https://github.com/ariakit/ariakit/issues/9024
  test(`${component} submits the selected value after a reset when it gets a name later`, async () => {
    const section = page.getByRole("region", { name: `${component} delivery` });
    const status = section.getByRole("status");
    await section.getByRole("button", { name: "Load times" }).click();
    await section.getByRole("button", { name: "Exclude time" }).click();
    await section.getByRole("button", { name: "Deliver" }).click();
    await expect
      .element(status.getByText("Delivery 1: Not included"))
      .toBeVisible();
    await section.getByRole("button", { name: "Include time" }).click();
    await section.getByRole("button", { name: "Reset" }).click();
    await section.getByRole("button", { name: "Deliver" }).click();
    await expect.element(status.getByText("Delivery 2: Noon")).toBeVisible();
  });
}
