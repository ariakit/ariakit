import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("rendered items follow DOM order while a moved input keeps its state", async () => {
  const order = page.getByRole("status", { name: "Rendered order" });
  const pear = page.getByRole("textbox", { name: "Pear" });
  const toggle = page.getByRole("button", { name: "Toggle Pear" });
  await expect.element(order).toHaveTextContent("Apple, Pear, Orange");
  await pear.fill("Draft");
  const input = pear.element();
  await page.getByRole("button", { name: "Reverse" }).click();
  await expect.element(order).toHaveTextContent("Orange, Pear, Apple");
  await toggle.click();
  await expect.element(order).toHaveTextContent("Orange, Apple");
  await page.getByRole("button", { name: "Remove first" }).click();
  await expect.poll(() => order.element().textContent).toBe("Apple");
  await toggle.click();
  await expect.element(order).toHaveTextContent("Pear, Apple");
  expect(pear.element()).toBe(input);
  await expect.element(pear).toHaveValue("Draft");
});
