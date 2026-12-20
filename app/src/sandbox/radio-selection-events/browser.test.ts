import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("does not change a native radio when focus returns to it", async () => {
  await page.getByRole("radio", { name: "Native apple" }).click();
  await expect
    .element(page.getByRole("status", { name: "Native change count" }))
    .toHaveTextContent("1");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("status", { name: "Native change count" }))
    .toHaveTextContent("3");
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("status", { name: "Native change count" }))
    .toHaveTextContent("3");
});

// https://github.com/ariakit/ariakit/issues/7898
test("selects a radio by click after the owner resets checked", async () => {
  await page.getByRole("radio", { name: "SMS" }).click();
  await expect.element(page.getByRole("radio", { name: "SMS" })).toBeChecked();
  await page.getByRole("button", { name: "Restore defaults" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Email" }))
    .toBeChecked();
  await page.getByRole("radio", { name: "SMS" }).click();
  await expect.element(page.getByRole("radio", { name: "SMS" })).toBeChecked();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect
    .element(page.getByRole("status", { name: "Saved channel" }))
    .toHaveTextContent("sms");
});

// https://github.com/ariakit/ariakit/issues/7898
test("selects a radio by arrow key after the owner resets checked", async () => {
  await page.getByRole("radio", { name: "SMS" }).click();
  await expect.element(page.getByRole("radio", { name: "SMS" })).toBeChecked();
  await page.getByRole("button", { name: "Restore defaults" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Email" }))
    .toBeChecked();
  // Clicking Email would select it and resync the store, which hides the bug,
  // so move focus to it without selecting it.
  page.getByRole("radio", { name: "Email" }).element().focus();
  await expect
    .element(page.getByRole("radio", { name: "Email" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("radio", { name: "SMS" })).toHaveFocus();
  await expect.element(page.getByRole("radio", { name: "SMS" })).toBeChecked();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect
    .element(page.getByRole("status", { name: "Saved channel" }))
    .toHaveTextContent("sms");
});
