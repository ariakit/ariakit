import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const itemCount = 200;

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Actions", exact: true }).click();
}

async function verifyMenuOpen(page: Page) {
  await expect(
    page.getByRole("menu", { name: "Actions", exact: true }),
  ).toBeVisible();
}

async function setupMenu(page: Page) {
  await openMenu(page);
  await verifyMenuOpen(page);
}

async function closeMenu(page: Page) {
  await page.keyboard.press("Escape");
}

async function verifyMenuClosed(page: Page) {
  await expect(
    page.getByRole("menu", { name: "Actions", exact: true }),
  ).not.toBeVisible();
}

async function setupMenuMove(page: Page) {
  await setupMenu(page);
  await page.keyboard.press("Home");
  await expect(
    page.getByRole("menuitem", { name: "Item 1", exact: true }),
  ).toHaveAttribute("data-active-item");
}

async function moveAcrossItems(page: Page) {
  for (let i = 1; i < itemCount; i++) {
    await page.keyboard.press("ArrowDown");
  }
}

async function verifyMovedAcrossItems(page: Page) {
  await expect(
    page.getByRole("menuitem", { name: `Item ${itemCount}`, exact: true }),
  ).toHaveAttribute("data-active-item");
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("open menu", async ({ perf }) => {
    await perf.measure(openMenu, {
      verify: verifyMenuOpen,
    });
  });

  test("close menu", async ({ perf }) => {
    await perf.measure(closeMenu, {
      setup: setupMenu,
      verify: verifyMenuClosed,
    });
  });

  test("move across items", async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      setup: setupMenuMove,
      verify: verifyMovedAcrossItems,
    });
  });

  // Same interaction as "open menu", but with the script profiler enabled so
  // the PR comment shows where the scripting time goes. Profiling adds
  // overhead, so the unprofiled test above is the one to read for timings.
  test("open menu (script profile)", async ({ perf }) => {
    await perf.measure(openMenu, {
      scriptProfile: true,
      profileLimit: 20,
      verify: verifyMenuOpen,
    });
  });
});
