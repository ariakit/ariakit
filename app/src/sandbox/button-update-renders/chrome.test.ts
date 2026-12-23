import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Setting state to the same value on mount doesn't render, but React keeps the
// update and renders again to process it after the first click or key press.
//
// Strict Mode is off because it runs effects twice on mount, which adds updates
// for the disabled buttons that a production build doesn't have.
test(
  "renders buttons and checkboxes once on the first click",
  { meta: { strictMode: false } },
  async () => {
    const updates = page.getByRole("status");
    await expect.element(updates).toHaveTextContent("0");

    await page.getByRole("button", { name: "Select all" }).click();
    await expect
      .element(page.getByRole("checkbox", { name: "Contract" }))
      .toBeChecked();
    // The second render has a lower priority, so wait for it before the check.
    await flushFrames();
    await expect.element(updates).toHaveTextContent("1");
  },
);
