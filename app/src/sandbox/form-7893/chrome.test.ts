import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/7893
test("validating stays true while a newer validation is pending", async () => {
  await page.getByRole("textbox", { name: "Username" }).click();
  await userEvent.keyboard("marta");
  await expect.element(page.getByText(/Username check: pending/)).toBeVisible();
  // Each cancelled check settles its validate() call one frame later, so cross
  // that frame before asserting the flag that must stay set.
  await flushFrames();
  await expect.element(page.getByText(/Validating: yes/)).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .toHaveAttribute("aria-disabled", "true");

  await page.getByRole("button", { name: "Finish username check" }).click();
  await expect.element(page.getByText("Username is taken")).toBeVisible();
  await expect.element(page.getByText(/Validating: no/)).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Add" }))
    .toHaveAttribute("aria-disabled", "true");
});

// https://github.com/ariakit/ariakit/issues/7893
test("submitting stays true while a newer submission is pending", async () => {
  await page.getByRole("textbox", { name: "Draft" }).click();
  await userEvent.keyboard("{Enter}");
  await userEvent.tab();
  await expect.element(page.getByText(/Pending saves: 2/)).toBeVisible();
  await expect.element(page.getByText(/Submitting: yes/)).toBeVisible();

  await page.getByRole("button", { name: "Finish oldest save" }).click();
  await expect.element(page.getByText(/Completed: 1/)).toBeVisible();
  // The first submit() call settles one frame after its callback completes, so
  // cross that frame before asserting the flag that must stay set.
  await flushFrames();
  await expect.element(page.getByText(/Pending saves: 1/)).toBeVisible();
  await expect.element(page.getByText(/Submitting: yes/)).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Save draft" }))
    .toHaveAttribute("aria-disabled", "true");

  await page.getByRole("button", { name: "Finish oldest save" }).click();
  await expect.element(page.getByText(/Completed: 2/)).toBeVisible();
  await expect.element(page.getByText(/Submitting: no/)).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Save draft" }))
    .not.toHaveAttribute("aria-disabled");
});
