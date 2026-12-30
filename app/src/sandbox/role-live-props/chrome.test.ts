import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("changing the wrapper or the element keeps the price in the current currency", async () => {
  const price = page.getByRole("status");
  const currency = page.getByRole("combobox", { name: "Currency" });
  const feature = page.getByRole("checkbox", { name: "Feature price" });
  await expect.element(price).toHaveTextContent("10 USD");
  await currency.selectOptions("EUR");
  await expect.element(price).toHaveTextContent("10 EUR");
  await feature.click();
  await expect
    .element(page.getByCss('section[role="status"]'))
    .toHaveTextContent("10 EUR");
  await currency.selectOptions("GBP");
  await expect.element(price).toHaveTextContent("10 GBP");
  await currency.selectOptions("USD");
  await expect.element(price).toHaveTextContent("10 USD");
  await feature.click();
  await expect
    .element(page.getByCss('div[role="status"]'))
    .toHaveTextContent("10 USD");
});

test("changing the title and click handler preserves the field and its value", async () => {
  const field = page.getByRole("textbox", { name: "Product" });
  const input = field.element();
  await field.click();
  await expect.element(page.getByText("New product")).toBeVisible();
  await field.fill("Sketchbook");
  await page.getByRole("button", { name: "Edit product" }).click();
  await expect.element(field).not.toHaveAttribute("title");
  expect(field.element()).toBe(input);
  await expect.element(field).toHaveValue("Sketchbook");
  await field.click();
  await expect.element(page.getByText("Editing product")).toBeVisible();
});
