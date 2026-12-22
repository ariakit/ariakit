import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const tabCount = 200;

async function mountTabs(page: Page) {
  await page.getByRole("button", { name: "Mount tabs", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: `Tab ${tabCount}` }),
  ).toBeVisible();
}

async function mountTabsWithoutIds(page: Page) {
  await page.getByRole("button", { name: "Mount tabs without ids" }).click();
  // The panel is visible and has a name only after the store pairs it with a
  // tab.
  await expect(page.getByRole("tabpanel", { name: "Tab 1" })).toBeVisible();
}

async function verifyTabControlsPanel(page: Page, label: string) {
  const panelId = await page
    .getByRole("tabpanel", { name: label })
    .getAttribute("id");
  if (!panelId) {
    throw new Error(`${label} panel must have an id`);
  }
  await expect(
    page.getByRole("tab", { name: label, exact: true }),
  ).toHaveAttribute("aria-controls", panelId);
}

async function verifyTabsMounted(page: Page) {
  await expect(
    page.getByRole("tab", { name: `Tab ${tabCount}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Tab 1", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tab", { name: "Tab 1", exact: true }),
  ).toHaveAttribute("type", "button");
  await expect(page.getByRole("tabpanel", { name: "Tab 1" })).toBeVisible();
  await verifyTabControlsPanel(page, "Tab 1");
}

async function setupTabs(page: Page) {
  await mountTabs(page);
  await verifyTabsMounted(page);
  const firstTab = page.getByRole("tab", { name: "Tab 1", exact: true });
  await firstTab.focus();
  await expect(firstTab).toBeFocused();
}

async function moveAcrossTabs(page: Page) {
  for (let i = 1; i < tabCount; i++) {
    await page.keyboard.press("ArrowRight");
  }
}

async function verifyMovedAcrossTabs(page: Page) {
  const lastTab = page.getByRole("tab", { name: `Tab ${tabCount}` });
  await expect(lastTab).toBeFocused();
  await expect(lastTab).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: `Tab ${tabCount}` }),
  ).toBeVisible();
  await verifyTabControlsPanel(page, `Tab ${tabCount}`);
}

// Moving focus also changes the selected tab and the visible panel.
withFramework(import.meta.dirname, async ({ test }) => {
  test("mount tabs", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(mountTabs, {
      scriptProfile: true,
      verify: verifyTabsMounted,
    });
  });

  // The store pairs each tab with a panel after both register, which can render
  // all of them again.
  test("mount tabs without ids", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(mountTabsWithoutIds, {
      scriptProfile: true,
      verify: verifyTabsMounted,
    });
  });

  test("move across tabs", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(moveAcrossTabs, {
      scriptProfile: true,
      setup: setupTabs,
      verify: verifyMovedAcrossTabs,
    });
  });
});
