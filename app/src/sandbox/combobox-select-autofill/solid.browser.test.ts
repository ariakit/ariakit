import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const role = page.getByRole("combobox", { name: "Role" });
// The native field used by browser autofill is hidden from assistive
// technology.
const native = page.getByCss("select[name=role]");

test("closed typeahead replaces the autofilled form value", async () => {
  await native.selectOptions("Tutor");
  await expect.element(role).toHaveAttribute("data-autofill");
  await page.getByRole("textbox", { name: "Email" }).click();
  await userEvent.tab();
  await expect.element(role).toHaveFocus();
  await userEvent.keyboard("p");
  await expect.element(role).toHaveTextContent("Parent");
  await expect.element(role).toHaveAttribute("aria-expanded", "false");
  await expect.element(role).not.toHaveAttribute("data-autofill");
  await expect.element(native).toHaveValue("Parent");
});

test("a declined role change restores the native selection", async () => {
  await page.getByRole("checkbox", { name: "Lock role" }).click();
  await native.selectOptions("Tutor");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Requested role: Tutor");
  await expect.element(role).toHaveTextContent("Student");
  await expect.element(role).not.toHaveAttribute("data-autofill");
  await expect.element(native).toHaveValue("Student");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(native).toHaveValue("Student");
  await expect
    .element(page.getByRole("checkbox", { name: "Lock role" }))
    .not.toBeChecked();
  await native.selectOptions("Parent");
  await expect.element(role).toHaveTextContent("Parent");
});
