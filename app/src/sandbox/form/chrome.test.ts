import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

function spyOnAlert() {
  return vi.spyOn(window, "alert").mockImplementation(() => {});
}

test("focus on the first input by tabbing", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .not.toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveFocus();
});

// Both fields show the browser's localized required-field message.
function getRequiredErrors() {
  const name = page.getByRole("textbox", { name: "Name" }).element();
  if (!(name instanceof HTMLInputElement)) {
    throw new Error("Missing name input");
  }
  return page.getByText(name.validationMessage);
}

test("show error on blur", async () => {
  const errors = getRequiredErrors();
  await expect.element(errors).toHaveLength(0);
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(errors).toHaveLength(1);
  await userEvent.tab();
  await expect.element(errors).toHaveLength(2);
});

test("show error on submit", async () => {
  const errors = getRequiredErrors();
  await userEvent.tab();
  await expect.element(errors).toHaveLength(0);
  await userEvent.keyboard("{Enter}");
  await expect.element(errors).toHaveLength(2);
});

test("focus on input with error on submit", async () => {
  await page.getByRole("button", { name: "Add" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveFocus();
});

test("fix error on change", async () => {
  const errors = getRequiredErrors();
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  await expect.element(errors).toHaveLength(2);
  await userEvent.keyboard("John");
  await expect.element(errors).toHaveLength(1);
});

test("reset form on reset", async () => {
  await userEvent.tab();
  await userEvent.keyboard("John");
  await userEvent.tab();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Reset" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveValue("");
});

test("submit form", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard("John");
  await userEvent.tab();
  await userEvent.keyboard("john@example.com");
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledWith(
    JSON.stringify({ name: "John", email: "john@example.com" }),
  );
});

test("reset form on submit", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard("John");
  await userEvent.tab();
  await userEvent.keyboard("john@example.com");
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledTimes(1);
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveValue("");
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveValue("");
});
