import { expect, test } from "vitest";
import { page } from "vitest/browser";

const nativeSelect = page.getByCss('select[name="role"]');

test("select has data-autofill attribute", async () => {
  await expect
    .element(page.getByRole("combobox"))
    .not.toHaveAttribute("data-autofill");
  await nativeSelect.selectOptions("Tutor");
  await expect
    .element(page.getByRole("combobox"))
    .toHaveAttribute("data-autofill");
});

test("focusing on native select moves focus to custom select", async () => {
  await expect.element(page.getByRole("combobox")).not.toHaveFocus();
  nativeSelect.element().focus();
  await expect.element(page.getByRole("combobox")).toHaveFocus();
});
