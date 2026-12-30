import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each field with its label", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Coupon" }))
    .toHaveAttribute("placeholder", "SPRING-25");
  await expect
    .element(page.getByRole("textbox", { name: "Filter" }))
    .toHaveAttribute("placeholder", "Type to filter");
  await expect
    .element(page.getByRole("textbox", { name: "Quantity" }))
    .toHaveValue("12");
  await expect
    .element(page.getByRole("textbox", { name: "Company" }))
    .toHaveAttribute("placeholder", "Oliveira Studio Ltd.");
  await expect
    .element(page.getByRole("textbox", { name: "Title" }))
    .toHaveValue("Notes on the spring release");
});
