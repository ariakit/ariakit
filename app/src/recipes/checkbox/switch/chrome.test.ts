import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to each switch and toggles it with Space", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("switch", { name: "Wi-Fi" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("switch", { name: "Bluetooth" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("switch", { name: "Bluetooth" }))
    .not.toBeChecked();
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("switch", { name: "Bluetooth" }))
    .toBeChecked();
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("switch", { name: "Bluetooth" }))
    .not.toBeChecked();
});

test("exposes each setting as a named and described switch", async () => {
  const group = page.getByRole("group", { name: "Connections" });
  const wifi = group.getByRole("switch", { name: "Wi-Fi" });
  await expect.element(wifi).toBeChecked();
  await expect
    .element(wifi)
    .toHaveAccessibleDescription("Connected to Garden 5G");
  await expect
    .element(group.getByRole("switch", { name: "Bluetooth" }))
    .not.toBeChecked();
  await expect
    .element(group.getByRole("switch", { name: "Location" }))
    .toBeChecked();
});

test("turns a switch on and off with a click on its label", async () => {
  const bluetooth = page.getByRole("switch", { name: "Bluetooth" });
  await page.getByText("Bluetooth").click();
  await expect.element(bluetooth).toBeChecked();
  await expect
    .element(bluetooth)
    .toHaveAccessibleDescription("Visible to nearby devices");
  await page.getByText("Bluetooth").click();
  await expect.element(bluetooth).not.toBeChecked();
  await expect.element(bluetooth).toHaveAccessibleDescription("Off");
});
