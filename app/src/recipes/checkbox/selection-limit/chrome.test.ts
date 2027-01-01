import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("disables the other toppings at the limit and tells why", async () => {
  const group = page.getByRole("group", { name: "Pick up to 3 toppings" });
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("2 of 3 picked.");
  await expect
    .element(group.getByRole("checkbox", { name: "Spinach" }))
    .toBeEnabled();
  await group.getByText("Carrots").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Carrots" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("3 of 3 picked. Clear one to pick another.");
  await expect
    .element(group.getByRole("checkbox", { name: "Spinach" }))
    .toBeDisabled();
  await expect
    .element(group.getByRole("checkbox", { name: "Cashews" }))
    .toBeDisabled();
  await expect
    .element(group.getByRole("checkbox", { name: "Salmon" }))
    .toBeEnabled();
});

test("enables the other toppings again when one is cleared", async () => {
  const group = page.getByRole("group", { name: "Pick up to 3 toppings" });
  await group.getByText("Carrots").click();
  await group.getByText("Salmon").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Salmon" }))
    .not.toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Spinach" }))
    .toBeEnabled();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("2 of 3 picked.");
  await group.getByText("Spinach").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Spinach" }))
    .toBeChecked();
});
