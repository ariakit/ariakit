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
    page.getByRole("button", { name: `Item ${itemCount}` }),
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
    page.getByRole("button", { name: `Item ${itemCount}` }),
  ).toBeFocused();
}

async function setupControlledComposite(page: Page) {
  await page
    .getByRole("button", { name: "Mount controlled composite" })
    .click();
  await expect(
    page.getByRole("button", { name: `Item ${itemCount}` }),
  ).toBeVisible();
}

async function updateControlledItems(page: Page) {
  const updateButton = page.getByRole("button", { name: "Update items" });
  for (let i = 0; i < updateCount; i++) {
    await updateButton.click();
  }
}

async function verifyControlledItemsUpdated(page: Page) {
  await expect(page.getByRole("status", { name: "Updates" })).toHaveText(
    String(updateCount),
  );
}

async function mountGrid(page: Page) {
  await page.getByRole("button", { name: "Mount grid" }).click();
}

async function verifyGridMounted(page: Page) {
  await expect(
    page.getByRole("gridcell", { name: `Item ${itemCount}` }),
  ).toHaveAttribute("aria-posinset", String(itemCount));
}

async function unmountComposite(page: Page) {
  await page.getByRole("button", { name: "Unmount composite" }).click();
  // The page unmounts it from a timer.
  await expect(page.getByLabel("Composite items")).toHaveCount(0);
}

async function verifyCompositeUnmounted(page: Page) {
  await expect(
    page.getByRole("button", { name: `Item ${itemCount}` }),
  ).toHaveCount(0);
}

// Controlled items also exercise updates that replace the item collection.
withFramework(import.meta.dirname, async ({ test }) => {
  test("mount composite", { tag: "@ci" }, async ({ perf }) => {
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

  test("move across items", { tag: "@ci" }, async ({ perf }) => {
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

  // Items that belong to rows also find their row and their position in it.
  test("mount grid", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(mountGrid, { verify: verifyGridMounted });
  });

  // Each item leaves the collection, which can cost more in longer lists.
  test("unmount composite", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(unmountComposite, {
      setup: setupComposite,
      verify: verifyCompositeUnmounted,
    });
  });

  test("mount controlled composite", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      (page) =>
        page
          .getByRole("button", { name: "Mount controlled composite" })
          .click(),
      {
        verify: verifyCompositeMounted,
      },
    );
  });

  test("update controlled items", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(updateControlledItems, {
      setup: setupControlledComposite,
      verify: verifyControlledItemsUpdated,
    });
  });
});
