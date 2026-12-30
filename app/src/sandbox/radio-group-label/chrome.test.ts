import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("RadioGroupLabel names the radio group", async () => {
  await expect
    .element(page.getByRole("radiogroup", { name: "Favorite fruit" }))
    .toHaveAccessibleName("Favorite fruit");
});

test("aria-label takes precedence over RadioGroupLabel", async () => {
  const group = page.getByRole("radiogroup", { name: "Shipping speed" });
  await expect.element(group).toHaveAccessibleName("Shipping speed");
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
});

test("RadioGroupLabel names a radio group rendered as a Group", async () => {
  await expect
    .element(page.getByRole("radiogroup", { name: "View" }))
    .toHaveAccessibleName("View");
});

test("RadioGroupLabel names a radio group rendered as a useGroup component", async () => {
  await expect
    .element(page.getByRole("radiogroup", { name: "Payment method" }))
    .toHaveAccessibleName("Payment method");
});

test("RadioGroupLabel does not rename a parent Group", async () => {
  await expect
    .element(page.getByRole("group", { name: "Notifications" }))
    .toHaveAccessibleName("Notifications");
  await expect
    .element(page.getByRole("radiogroup", { name: "Email frequency" }))
    .toHaveAccessibleName("Email frequency");
});
