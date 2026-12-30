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

test("keeps the Arabic version in its own group", async () => {
  const english = page.getByRole("radiogroup", { name: "Shipping method" });
  const arabic = page.getByRole("radiogroup", { name: "طريقة الشحن" });
  await expect
    .element(arabic.getByRole("radio", { name: "عادي مجاني" }))
    .toBeChecked();
  await expect
    .element(arabic.getByRole("radio", { name: "في اليوم نفسه 25 $" }))
    .toHaveAccessibleDescription("غير متاح للرمز البريدي 94107");
  await arabic.getByText("سريع").click();
  await expect
    .element(arabic.getByRole("radio", { name: "سريع 12 $" }))
    .toBeChecked();
  await expect
    .element(english.getByRole("radio", { name: "Standard Free" }))
    .toBeChecked();
});
