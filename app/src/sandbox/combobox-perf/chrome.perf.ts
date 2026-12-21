import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const itemCount = 200;

async function openCombobox(page: Page) {
  await page
    .getByRole("combobox", { name: "Search items", exact: true })
    .click();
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
    page.getByRole("option", { name: `Item ${itemCount}`, exact: true }),
  ).toHaveAttribute("data-active-item");
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("open combobox", async ({ perf }) => {
    await perf.measure(openCombobox, {
      verify: verifyComboboxOpen,
    });
  });

  test("close combobox", async ({ perf }) => {
    await perf.measure(closeCombobox, {
      setup: setupCombobox,
      verify: verifyComboboxClosed,
    });
  });

  test("move across items", async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      setup: setupComboboxMove,
      verify: verifyMovedAcrossItems,
    });
  });

  // Same interaction as "open combobox", but with the script profiler enabled
  // so the PR comment shows where the scripting time goes. Profiling adds
  // overhead, so the unprofiled test above is the one to read for timings.
  test("open combobox (script profile)", async ({ perf }) => {
    await perf.measure(openCombobox, {
      scriptProfile: true,
      profileLimit: 20,
      verify: verifyComboboxOpen,
    });
  });
});
