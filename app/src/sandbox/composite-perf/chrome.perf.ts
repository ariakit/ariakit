import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const itemCount = 400;
const updateCount = 20;

async function mountComposite(page: Page) {
  const mountButton = page.getByRole("button", { name: "Mount composite" });
  await mountButton.click();
}

async function verifyCompositeMounted(page: Page) {
  await expect(
    page.getByRole("button", { name: `Item ${itemCount}` }),
  ).toBeVisible();
}

async function setupComposite(page: Page) {
  await page.getByRole("button", { name: "Mount composite" }).click();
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

async function setupScrollableComposite(page: Page) {
  await page
    .getByRole("button", { name: "Mount scrollable composite" })
    .click();
  await expect(
    page.getByRole("option", { name: "Item 1", exact: true }),
  ).toBeInViewport();
}

// Scroll like a wheel gesture, a short distance in each frame.
async function scrollItems(page: Page) {
  await page.getByRole("listbox").evaluate(async (element) => {
    for (let i = 0; i < 120; i++) {
      element.scrollTop += 60;
      await new Promise(requestAnimationFrame);
    }
  });
}

async function verifyItemsScrolled(page: Page) {
  await expect(
    page.getByRole("option", { name: "Item 1", exact: true }),
  ).not.toBeInViewport();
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

  // The other scroll benchmarks of collections render only the items in view.
  // Here the store tracks all the items while they scroll.
  test("scroll across items", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(scrollItems, {
      setup: setupScrollableComposite,
      verify: verifyItemsScrolled,
    });
  });

  test("update controlled items", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(updateControlledItems, {
      setup: setupControlledComposite,
      verify: verifyControlledItemsUpdated,
    });
  });
});
