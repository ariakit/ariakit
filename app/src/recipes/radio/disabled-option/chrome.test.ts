import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tells why a card is disabled and skips it with the arrow keys", async () => {
  const group = page.getByRole("radiogroup", { name: "Shipping method" });
  const sameDay = group.getByRole("radio", { name: "Same day $25" });
  await expect.element(sameDay).toBeDisabled();
  await expect
    .element(sameDay)
    .toHaveAccessibleDescription("Not available for 94107");
  await group.getByText("Standard").click();
  await expect
    .element(group.getByRole("radio", { name: "Standard Free" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(group.getByRole("radio", { name: "Express $12" }))
    .toBeChecked();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(group.getByRole("radio", { name: "Standard Free" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "Standard Free" }))
    .toHaveFocus();
});

test("adds the price of the method to the amount to pay", async () => {
  await expect
    .element(page.getByRole("button", { name: "Pay $84" }))
    .toBeVisible();
  await page.getByText("Express").click();
  await expect
    .element(page.getByRole("button", { name: "Pay $96" }))
    .toBeVisible();
});
