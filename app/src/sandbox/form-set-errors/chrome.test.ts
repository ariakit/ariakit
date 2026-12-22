import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

function getError(form: string, index: number) {
  return page.getByRole("form", { name: form }).getByRole("alert").nth(index);
}

function getUpdates(form: string) {
  return page
    .getByRole("list", { name: `${form} error updates` })
    .getByRole("listitem");
}

test("sets the native errors together before the custom validation", async () => {
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect
    .element(getError("Contact", 2))
    .toHaveTextContent("Add a phone number");
  await expect.element(getError("Contact", 0)).not.toBeEmptyDOMElement();
  await expect.element(getError("Contact", 1)).not.toBeEmptyDOMElement();
  // One update for the native errors, and one for the custom error.
  const updates = getUpdates("Contact");
  await expect.element(updates).toHaveLength(2);
  await expect.element(updates.nth(0)).toHaveTextContent("Name, Email, Phone");
  await expect.element(updates.nth(1)).toHaveTextContent("Name, Email, Phone");
});

test("only reports the fields that are still invalid", async () => {
  await page.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
  await userEvent.keyboard("{Enter}");
  await expect.element(getError("Contact", 0)).not.toBeEmptyDOMElement();
  await expect.element(getError("Contact", 1)).toBeEmptyDOMElement();
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveAttribute("aria-invalid", "false");
});

test("sets the error of a field that changes its name during the validation", async () => {
  // Hold the lookup until the field has changed its name.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  await page.getByRole("button", { name: "Save address" }).click();
  // The callback between the fields can read the error of the first one.
  await expect
    .element(page.getByText("Lookup: Checking a missing city"))
    .toBeVisible();
  await page.getByRole("button", { name: "Use the work address" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Work street" }))
    .toBeVisible();
  await vi.advanceTimersByTimeAsync(300);
  await expect.element(page.getByText("Lookup: Checked")).toBeVisible();
  await expect.element(getError("Address", 1)).not.toBeEmptyDOMElement();
  await expect
    .element(page.getByRole("textbox", { name: "Work street" }))
    .toHaveAttribute("aria-invalid", "true");
  const updates = getUpdates("Address");
  await expect.element(updates.nth(0)).toHaveTextContent("City");
  await expect.element(updates.last()).toHaveTextContent("City, Work street");
});

test("sets the native error when the store wraps the validation callbacks", async () => {
  await page.getByRole("button", { name: "Save coupon" }).click();
  await expect.element(getError("Coupon", 0)).not.toBeEmptyDOMElement();
  await expect
    .element(page.getByRole("textbox", { name: "Coupon" }))
    .toHaveAttribute("aria-invalid", "true");
  await expect.element(page.getByText("Callbacks: 0")).not.toBeInTheDocument();
});
