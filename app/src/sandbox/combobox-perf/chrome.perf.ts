import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const itemCount = 200;

async function openCombobox(page: Page) {
  await page.getByRole("combobox", { name: "Search items" }).click();
}

async function verifyComboboxOpen(page: Page) {
  await expect(page.getByRole("listbox")).toBeVisible();
}

async function setupCombobox(page: Page) {
  await openCombobox(page);
  await verifyComboboxOpen(page);
}

async function closeCombobox(page: Page) {
  await page.keyboard.press("Escape");
}

async function verifyComboboxClosed(page: Page) {
  await expect(page.getByRole("listbox")).not.toBeVisible();
}

async function setupComboboxMove(page: Page) {
  await setupCombobox(page);
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("option", { name: "Item 1", exact: true }),
  ).toHaveAttribute("data-active-item");
}

async function moveAcrossItems(page: Page) {
  for (let i = 1; i < itemCount; i++) {
    await page.keyboard.press("ArrowDown");
  }
}

async function verifyMovedAcrossItems(page: Page) {
  await expect(
    page.getByRole("option", { name: `Item ${itemCount}` }),
  ).toHaveAttribute("data-active-item");
}

// A long list makes the cost of updating options on each key press visible.
withFramework(import.meta.dirname, async ({ test }) => {
  test("open combobox", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(openCombobox, {
      verify: verifyComboboxOpen,
    });
  });

  test("close combobox", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(closeCombobox, {
      setup: setupCombobox,
      verify: verifyComboboxClosed,
    });
  });

  test("move across items", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      setup: setupComboboxMove,
      verify: verifyMovedAcrossItems,
    });
  });

  // Run locally to attribute scripting costs without profiling the timing test.
  test("open combobox (script profile)", async ({ perf }) => {
    await perf.measure(openCombobox, {
      scriptProfile: true,
      profileLimit: 20,
      verify: verifyComboboxOpen,
    });
  });
});
