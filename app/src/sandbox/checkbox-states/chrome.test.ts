import { expect, test } from "vitest";
import { page } from "vitest/browser";

function checkbox(name: string) {
  return page.getByRole("checkbox", { name });
}

test("a mixed checkbox submits its native default value after activation", async () => {
  const alerts = checkbox("Alerts");
  const form = page.getByRole("form").element() as HTMLFormElement;
  await expect.element(alerts).toHaveAttribute("aria-checked", "mixed");
  await expect.element(alerts).toHaveProperty("indeterminate", true);
  expect(new FormData(form).has("alerts")).toBe(false);
  await alerts.click();
  await expect.element(alerts).toBeChecked();
  await expect.element(alerts).toHaveProperty("indeterminate", false);
  expect(new FormData(form).get("alerts")).toBe("on");
});

test("restores controlled and cancelled changes", async () => {
  const locked = checkbox("Locked");
  await locked.click();
  await expect.element(locked).toHaveProperty("indeterminate", true);
  await expect.element(locked).toHaveProperty("checked", false);
  const cancelled = checkbox("Cancelled");
  await cancelled.click();
  await expect.element(cancelled).toHaveProperty("checked", false);
  await expect.element(cancelled).toHaveAttribute("aria-checked", "false");
  await expect.element(checkbox("Disabled")).toBeDisabled();
  await expect.element(checkbox("Disabled")).toBeChecked();
});

test("checkmarks follow the rendered checkbox unless explicitly overridden", async () => {
  const indicator = checkbox("Indicator");
  await expect.element(indicator).toHaveProperty("textContent", "Indicator");
  expect(indicator.element().querySelector("svg")).toBeNull();
  await indicator.click();
  await expect
    .element(indicator)
    .toHaveProperty("textContent", "IndicatorActive");
  expect(
    indicator.element().querySelector('[aria-hidden="true"] svg'),
  ).not.toBeNull();
  await indicator.click();
  await expect.element(indicator).toHaveProperty("textContent", "Indicator");
  expect(indicator.element().querySelector("svg")).toBeNull();
});

test("controlled providers preserve numeric values and respond to external changes", async () => {
  const first = checkbox("First");
  const second = checkbox("Second");
  await expect.element(first).toBeChecked();
  await expect.element(second).not.toBeChecked();
  await second.click();
  await expect.element(page.getByRole("status")).toHaveTextContent("1,2");
  await first.click();
  await expect
    .element(page.getByRole("status"))
    .toHaveProperty("textContent", "2");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect.element(first).not.toBeChecked();
  await expect.element(second).not.toBeChecked();
});
