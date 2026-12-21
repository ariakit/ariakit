import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const countryCount = 243;
const filteredCountryCount = 5;
const defaultCountry = "Afghanistan";
const firstFilteredCountry = "Tanzania, United Republic of";
const lastCountry = "Zimbabwe";
const searchQuery = "United";

function getTrigger(page: Page) {
  return page.getByRole("combobox", { name: "Country", exact: true });
}

function getSearchInput(page: Page) {
  return page.getByRole("combobox", { name: "Search countries", exact: true });
}

async function openComboboxSelect(page: Page) {
  await getTrigger(page).click();
  await page.getByRole("listbox").waitFor({ state: "visible" });
}

async function verifyComboboxSelectOpen(page: Page) {
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(getSearchInput(page)).toBeFocused();
  await expect(page.getByRole("option")).toHaveCount(countryCount);
  await expect(
    page.getByRole("option", { name: defaultCountry, exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("option", { name: defaultCountry, exact: true }),
  ).toHaveAttribute("data-active-item");
}

async function closeComboboxSelect(page: Page) {
  await page.keyboard.press("Escape");
  await page.getByRole("listbox").waitFor({ state: "hidden" });
}

async function verifyComboboxSelectClosed(page: Page) {
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(getTrigger(page)).toBeFocused();
}

async function setupItemMovement(page: Page) {
  await openComboboxSelect(page);
  await verifyComboboxSelectOpen(page);
}

async function moveAcrossItems(page: Page) {
  for (let index = 1; index < countryCount; index++) {
    await page.keyboard.press("ArrowDown");
  }
  await page
    .locator("[data-active-item][data-restore-sentinel]")
    .waitFor({ state: "attached" });
}

async function verifyMovedAcrossItems(page: Page) {
  await expect(getSearchInput(page)).toBeFocused();
  await expect(
    page.getByRole("option", { name: lastCountry, exact: true }),
  ).toHaveAttribute("data-active-item");
}

async function setupFilteredItems(page: Page) {
  await openComboboxSelect(page);
  const input = getSearchInput(page);
  await input.fill(searchQuery);
  await expect(input).toHaveValue(searchQuery);
  await expect(page.getByRole("option")).toHaveCount(filteredCountryCount);
  await expect(
    page.getByRole("option", { name: firstFilteredCountry, exact: true }),
  ).toHaveAttribute("data-active-item");
  await expect(
    page.getByRole("option", { name: lastCountry, exact: true }),
  ).toHaveCount(0);
  await input.selectText();
}

async function restoreFilteredItems(page: Page) {
  await page.keyboard.press("Backspace");
  await page.locator("[data-restore-sentinel]").waitFor({ state: "attached" });
}

async function verifyFilteredItemsRestored(page: Page) {
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(getSearchInput(page)).toHaveValue("");
  await expect(getSearchInput(page)).toBeFocused();
  await expect(page.getByRole("option")).toHaveCount(countryCount);
  await expect(
    page.getByRole("option", { name: defaultCountry, exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("option", { name: lastCountry, exact: true }),
  ).toHaveAttribute("data-restore-sentinel");
}

// Keep this file path, the fixture data, and these test names stable when the
// composed controls are replaced with ComboboxSelect so perf CI can pair them.
withFramework(import.meta.dirname, async ({ test }) => {
  test("open combobox select", async ({ perf }) => {
    await perf.measure(openComboboxSelect, {
      verify: verifyComboboxSelectOpen,
    });
  });

  test("close combobox select", async ({ perf }) => {
    await perf.measure(closeComboboxSelect, {
      setup: openComboboxSelect,
      verify: verifyComboboxSelectClosed,
    });
  });

  test("move across items", async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      setup: setupItemMovement,
      verify: verifyMovedAcrossItems,
    });
  });

  test("restore filtered items", async ({ perf }) => {
    await perf.measure(restoreFilteredItems, {
      scriptProfile: true,
      profileLimit: 20,
      setup: setupFilteredItems,
      verify: verifyFilteredItemsRestored,
    });
  });
});
