import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("names a group by its label and starts from its default value", async () => {
  const group = page.getByRole("radiogroup", { name: "Plan" });
  await expect.element(group.getByRole("radio", { name: "Pro" })).toBeChecked();
  await group.getByRole("radio", { name: "Hobby" }).click();
  await expect
    .element(group.getByRole("radio", { name: "Hobby" }))
    .toBeChecked();
  await expect
    .element(group.getByRole("radio", { name: "Pro" }))
    .not.toBeChecked();
});

test("names a group by aria-label over its label", async () => {
  const group = page.getByRole("radiogroup", { name: "Color theme" });
  await expect
    .element(group.getByRole("radio", { name: "Light" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("radiogroup", { name: "Theme" }))
    .not.toBeInTheDocument();
});

test("controls a group through value and setValue", async () => {
  const group = page.getByRole("radiogroup", { name: "Size" });
  await expect
    .element(group.getByRole("radio", { name: "Medium" }))
    .toBeChecked();
  await group.getByRole("radio", { name: "Large" }).click();
  await expect.element(page.getByText("Selected size: l")).toBeInTheDocument();
  await expect
    .element(group.getByRole("radio", { name: "Large" }))
    .toBeChecked();
  await page.getByRole("button", { name: "Reset size" }).click();
  await expect
    .element(group.getByRole("radio", { name: "Small" }))
    .toBeChecked();
});

test("names a group by a fragment label", async () => {
  const group = page.getByRole("radiogroup", {
    name: "Notifications (optional)",
  });
  await expect
    .element(group.getByRole("radio", { name: "Email" }))
    .toBeChecked();
});

test("labels a group of cards in a grid synced with a store prop", async () => {
  const group = page.getByRole("radiogroup", { name: "Billing" });
  await expect
    .element(group.getByRole("radio", { name: "Monthly" }))
    .toBeChecked();
  // The card hides its input, so click the card text.
  await group.getByText("Yearly").click();
  await expect.element(page.getByText("Billing: yearly")).toBeInTheDocument();
});

test("keeps the state of a nested group apart", async () => {
  const shipping = page.getByRole("radiogroup", { name: "Shipping" });
  const delivery = page.getByRole("radiogroup", { name: "Delivery window" });
  await expect
    .element(shipping.getByRole("radio", { name: "Express" }))
    .toBeChecked();
  await expect
    .element(delivery.getByRole("radio", { name: "Morning" }))
    .toBeChecked();
  await delivery.getByRole("radio", { name: "Evening" }).click();
  await expect
    .element(delivery.getByRole("radio", { name: "Evening" }))
    .toBeChecked();
  await expect
    .element(shipping.getByRole("radio", { name: "Express" }))
    .toBeChecked();
  await shipping.getByRole("radio", { name: "Standard" }).click();
  await expect
    .element(shipping.getByRole("radio", { name: "Standard" }))
    .toBeChecked();
  await expect
    .element(delivery.getByRole("radio", { name: "Evening" }))
    .toBeChecked();
});

test("keeps toolbar items on the toolbar around a group", async () => {
  page.getByRole("button", { name: "Bold" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
  const group = page.getByRole("radiogroup", { name: "Alignment" });
  await expect
    .element(group.getByRole("radio", { name: "Start" }))
    .toBeChecked();
  await group.getByRole("radio", { name: "Center" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(group.getByRole("radio", { name: "End" })).toHaveFocus();
  await expect.element(group.getByRole("radio", { name: "End" })).toBeChecked();
});
