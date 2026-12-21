import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const itemCount = 400;
const updateCount = 20;

async function mountComposite(page: Page) {
  const mountButton = page.getByRole("button", {
    name: "Mount composite",
    exact: true,
  });
  await mountButton.click();
}

async function verifyCompositeMounted(page: Page) {
  await expect(
    page.getByRole("button", { name: `Item ${itemCount}`, exact: true }),
  ).toBeVisible();
}

async function setupComposite(page: Page) {
  await page
    .getByRole("button", { name: "Mount composite", exact: true })
    .click();
  const firstItem = page.getByRole("button", { name: "Item 1", exact: true });
  await expect(firstItem).toBeVisible();
  await firstItem.focus();
  await expect(firstItem).toBeFocused();
}

async function moveAcrossItems(page: Page) {
  for (let i = 1; i < itemCount; i++) {
    await page.keyboard.press("ArrowRight");
  }
}

async function verifyMovedAcrossItems(page: Page) {
  await expect(
    page.getByRole("button", { name: `Item ${itemCount}`, exact: true }),
  ).toBeFocused();
}

async function setupControlledComposite(page: Page) {
  await page
    .getByRole("button", { name: "Mount controlled composite", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: `Item ${itemCount}`, exact: true }),
  ).toBeVisible();
}

async function updateControlledItems(page: Page) {
  const updateButton = page.getByRole("button", {
    name: "Update items",
    exact: true,
  });
  for (let i = 0; i < updateCount; i++) {
    await updateButton.click();
  }
}

async function verifyControlledItemsUpdated(page: Page) {
  await expect(
    page.getByRole("status", { name: "Updates", exact: true }),
  ).toHaveText(String(updateCount));
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("mount composite", async ({ perf }) => {
    await perf.measure(mountComposite, {
      verify: verifyCompositeMounted,
    });
  });

  test("mount composite (script profile)", async ({ perf }) => {
    await perf.measure(mountComposite, {
      scriptProfile: true,
      profileLimit: 20,
      verify: verifyCompositeMounted,
    });
  });

  test("move across items", async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      setup: setupComposite,
      verify: verifyMovedAcrossItems,
    });
  });

  test("move across items (script profile)", async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      scriptProfile: true,
      profileLimit: 20,
      setup: setupComposite,
      verify: verifyMovedAcrossItems,
    });
  });

  test("mount controlled composite", async ({ perf }) => {
    await perf.measure(
      (page) =>
        page
          .getByRole("button", {
            name: "Mount controlled composite",
            exact: true,
          })
          .click(),
      {
        verify: verifyCompositeMounted,
      },
    );
  });

  test("update controlled items", async ({ perf }) => {
    await perf.measure(updateControlledItems, {
      setup: setupControlledComposite,
      verify: verifyControlledItemsUpdated,
    });
  });
});
