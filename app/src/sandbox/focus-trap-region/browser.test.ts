import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("wraps backward from the first tabbable element", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Trap multiple" });
  await checkbox.click();
  await expect.element(checkbox).toHaveFocus();

  await userEvent.tab({ shift: true });

  await expect
    .element(page.getByRole("textbox", { name: "Multi input" }))
    .toHaveFocus();
});

test("keeps focus on a single tabbable element", async () => {
  await page.getByRole("checkbox", { name: "Enable single trap" }).click();

  const button = page.getByRole("button", { name: "Single button" });
  await button.click();
  await expect.element(button).toHaveFocus();

  await userEvent.tab();
  await expect.element(button).toHaveFocus();

  await userEvent.tab({ shift: true });
  await expect.element(button).toHaveFocus();
});

test("keeps focus on an explicitly focusable empty region", async () => {
  await page.getByRole("checkbox", { name: "Enable empty trap" }).click();
  page.getByRole("button", { name: "Before empty" }).element().focus();

  await userEvent.tab();

  await expect
    .element(page.getByRole("region", { name: "Empty focus trap" }))
    .toHaveFocus();
});

test("keeps focus when enabled changes inside the region", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Trap multiple" });
  checkbox.element().focus();
  await expect.element(checkbox).toHaveFocus();

  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).toBeChecked();
  await expect.element(checkbox).toHaveFocus();

  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).not.toBeChecked();
  await expect.element(checkbox).toHaveFocus();

  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).toBeChecked();
  await expect.element(checkbox).toHaveFocus();

  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("textbox", { name: "Multi input" }))
    .toHaveFocus();
});
