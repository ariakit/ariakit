import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("submit button is disabled by default", async () => {
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .toHaveAttribute("aria-disabled", "true");
});

test("submit button is disabled when the form resets", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.tab();
  await userEvent.keyboard("a@a");
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .not.toHaveAttribute("aria-disabled");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .toHaveAttribute("aria-disabled");
});

test("submit button is disabled when the form is submitted", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.tab();
  await userEvent.keyboard("a@a");
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .not.toHaveAttribute("aria-disabled");
  await page.getByRole("button", { name: "Add" }).click();
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .toHaveAttribute("aria-disabled");
});

test("submit button is disabled when the form becomes invalid", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.tab();
  await userEvent.keyboard("a@a");
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .not.toHaveAttribute("aria-disabled");
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .toHaveAttribute("aria-disabled");
});
