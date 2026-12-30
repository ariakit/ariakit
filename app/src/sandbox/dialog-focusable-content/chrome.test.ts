import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Strict Mode is off because it renders each component twice.
test(
  "does not render the buttons again after the dialog opens",
  { meta: { strictMode: false } },
  async () => {
    await page.getByRole("button", { name: "Open options" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copy" }))
      .toHaveFocus();
    // The dialog renders again after it moves focus, so wait for that render.
    await flushFrames();
    await expect.element(page.getByRole("status")).toHaveTextContent("0");
  },
);

test("focuses an element that mounts after the dialog opens", async () => {
  await page.getByRole("button", { name: "Open options" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copy" }))
    .toHaveFocus();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect
    .element(page.getByRole("button", { name: "Confirm" }))
    .toHaveFocus();
});
