import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";

const cycleCount = 3;

function getMenu(page: Page) {
  return page.getByRole("menu", { name: "Actions" });
}

async function setupMenu(page: Page) {
  await page.getByRole("button", { name: "Actions" }).click();
  await expect(getMenu(page)).toBeVisible();
}

async function closeAndReopenMenu(page: Page) {
  for (let i = 0; i < cycleCount; i++) {
    await page.keyboard.press("Escape");
    // The menu returns focus to its button, which must be there to open it.
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-haspopup") === "menu",
    );
    // The menu closes again if something opens it in the two frames after
    // Escape, and nothing on the page tells when they end.
    await flushFrames(page);
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("role") === "menuitem",
    );
  }
}

async function verifyMenuOpen(page: Page) {
  await expect(
    page.getByRole("menuitem", { name: "Item 1", exact: true }),
  ).toBeFocused();
}

// A menu without unmountOnHide keeps its items in the page, and each item can
// render again when the menu closes and opens.
withFramework(import.meta.dirname, async ({ test }) => {
  test("close and reopen a mounted menu", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(closeAndReopenMenu, {
      setup: setupMenu,
      verify: verifyMenuOpen,
    });
  });
});
