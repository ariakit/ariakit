import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("disables the other topics at the limit and tells why", async () => {
  const group = page.getByRole("group", { name: "Pick up to 3 topics" });
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("2 of 3 picked.");
  await expect
    .element(group.getByRole("checkbox", { name: "Sales" }))
    .toBeEnabled();
  await group.getByText("Product").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Product" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("3 of 3 picked. Clear a topic to pick another.");
  await expect
    .element(group.getByRole("checkbox", { name: "Sales" }))
    .toBeDisabled();
  await expect
    .element(group.getByRole("checkbox", { name: "Marketing" }))
    .toBeDisabled();
  await expect
    .element(group.getByRole("checkbox", { name: "Design" }))
    .toBeEnabled();
});

test("enables the other topics again when a topic is cleared", async () => {
  const group = page.getByRole("group", { name: "Pick up to 3 topics" });
  await group.getByText("Product").click();
  await group.getByText("Design").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Design" }))
    .not.toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: "Sales" }))
    .toBeEnabled();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("2 of 3 picked.");
  await group.getByText("Sales").click();
  await expect
    .element(group.getByRole("checkbox", { name: "Sales" }))
    .toBeChecked();
});
