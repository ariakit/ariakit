import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const control = page.getByRole("switch", { name: "Airplane mode" });

test("turns on and off on click, Enter, and Space", async () => {
  await expect.element(control).not.toBeChecked();
  await control.click();
  await expect.element(control).toBeChecked();
  await expect.element(page.getByText("On")).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(control).not.toBeChecked();
  await expect.element(page.getByText("Off")).toBeVisible();
  await userEvent.keyboard(" ");
  await expect.element(control).toBeChecked();
  await expect.element(control).toHaveFocus();
});

test("people can reach the div with the Tab key", async () => {
  await expect.element(control).toBeVisible();
  expect(control.element().tagName).toBe("DIV");
  await userEvent.tab();
  await expect.element(control).toHaveFocus();
});
