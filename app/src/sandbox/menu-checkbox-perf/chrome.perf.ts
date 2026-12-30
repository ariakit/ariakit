import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const toggleCount = 10;

function getLabel(page: Page, index: number) {
  return page.getByRole("menuitemcheckbox", {
    name: `Label ${index}`,
    exact: true,
  });
}

async function setupLabels(page: Page) {
  await page.getByRole("button", { name: "Labels" }).click();
  await expect(page.getByRole("menu", { name: "Labels" })).toBeVisible();
  await page.keyboard.press("Home");
  await expect(getLabel(page, 1)).toBeFocused();
}

async function checkLabels(page: Page) {
  for (let i = 1; i <= toggleCount; i++) {
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
  }
}

async function verifyLabelsChecked(page: Page) {
  await expect(getLabel(page, toggleCount + 1)).toBeFocused();
  await expect(
    page.getByRole("menuitemcheckbox", { checked: true }),
  ).toHaveCount(toggleCount);
}

// Items that share an array value can all render again when one is checked.
withFramework(import.meta.dirname, async ({ test }) => {
  test("check items in a long group", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(checkLabels, {
      setup: setupLabels,
      verify: verifyLabelsChecked,
    });
  });
});
