import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// Role locators run in the page and would count as scripting, so the measured
// click finds the checkbox by its id.
async function selectAll(page: Page) {
  await page.locator("#select-all").click();
}

async function verifyAllSelected(page: Page) {
  await expect(page.getByRole("status", { name: "Selected files" })).toHaveText(
    "300",
  );
  await expect(page.getByRole("checkbox", { name: "File 300" })).toBeChecked();
}

// The first click after the page loads updates every checkbox and button. A
// redundant state update on mount would make each of them render twice.
withFramework(import.meta.dirname, async ({ test }) => {
  test("select all files", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(selectAll, { verify: verifyAllSelected });
  });
});
