import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const permissionCount = 300;
const toggledPermissionCount = 10;

async function setupRole(page: Page) {
  await page.getByRole("button", { name: "Edit role" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(permissionCount);
  await page.getByRole("checkbox").first().focus();
}

async function togglePermissions(page: Page) {
  for (let i = 0; i < toggledPermissionCount; i++) {
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
  }
}

async function verifyToggledPermissions(page: Page) {
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(
    toggledPermissionCount,
  );
}

withFramework(import.meta.dirname, async ({ test }) => {
  // The checkboxes share an array value, so a toggle can render all of them.
  test("toggle permissions", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(togglePermissions, {
      setup: setupRole,
      verify: verifyToggledPermissions,
    });
  });
});
