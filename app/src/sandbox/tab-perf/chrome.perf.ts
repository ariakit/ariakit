import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const tabCount = 200;

async function mountTabs(page: Page) {
  await page.getByRole("button", { name: "Mount tabs", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: `Tab ${tabCount}`, exact: true }),
  ).toBeVisible();
}

async function verifyTabControlsPanel(page: Page, label: string) {
  const panelId = await page
    .getByRole("tabpanel", { name: label, exact: true })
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
    page.getByRole("tab", { name: `Tab ${tabCount}`, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Tab 1", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tab", { name: "Tab 1", exact: true }),
  ).toHaveAttribute("type", "button");
  await expect(
    page.getByRole("tabpanel", { name: "Tab 1", exact: true }),
  ).toBeVisible();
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
  const lastTab = page.getByRole("tab", {
    name: `Tab ${tabCount}`,
    exact: true,
  });
  await expect(lastTab).toBeFocused();
  await expect(lastTab).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: `Tab ${tabCount}`, exact: true }),
  ).toBeVisible();
  await verifyTabControlsPanel(page, `Tab ${tabCount}`);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("mount tabs", async ({ perf }) => {
    await perf.measure(mountTabs, {
      scriptProfile: true,
      verify: verifyTabsMounted,
    });
  });

  test("move across tabs", async ({ perf }) => {
    await perf.measure(moveAcrossTabs, {
      scriptProfile: true,
      setup: setupTabs,
      verify: verifyMovedAcrossTabs,
    });
  });
});
