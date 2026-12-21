import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const groupCount = 200;
const itemsPerGroup = 50;
const itemSize = 20;
const groupSize = itemsPerGroup * itemSize;
const updateCount = 20;
const toggleCount = 10;
const scrollGroupIndices = Array.from({ length: 20 }, (_, index) => {
  return Math.min((index + 1) * 10, groupCount - 1);
});

function getGroupFirstItemLabel(groupIndex: number) {
  return `Item ${groupIndex * itemsPerGroup + 1}`;
}

async function verifyRendererMounted(page: Page) {
  await expect(page.getByRole("listitem", { name: "Item 10" })).toBeVisible();
}

async function mountRenderer(page: Page) {
  await page.getByRole("button", { name: "Mount nested renderers" }).click();
  await verifyRendererMounted(page);
}

async function rerenderNestedRenderers(page: Page) {
  const updateButton = page.getByRole("button", {
    name: "Rerender nested renderers",
  });
  for (let index = 0; index < updateCount; index += 1) {
    await updateButton.click();
  }
  await expect(page.getByRole("status", { name: "Updates" })).toHaveText(
    String(updateCount),
  );
  await expect(page.getByRole("listitem", { name: "Item 10" })).toHaveAttribute(
    "data-update",
    String(updateCount),
  );
}

async function verifyNestedRenderersUpdated(page: Page) {
  await expect(page.getByRole("status", { name: "Updates" })).toHaveText(
    String(updateCount),
  );
  await expect(page.getByRole("listitem", { name: "Item 10" })).toHaveAttribute(
    "data-update",
    String(updateCount),
  );
}

async function toggleRendererItems(page: Page) {
  const toggleButton = page.getByRole("button", {
    name: "Toggle renderer items",
  });
  for (let index = 0; index < toggleCount; index += 1) {
    const itemsVisible = index % 2 === 1;
    await toggleButton.click();
    await expect(
      page.getByRole("status", { name: "Items visible" }),
    ).toHaveText(itemsVisible ? "yes" : "no");
    await expect(page.getByRole("listitem", { name: "Item 10" })).toHaveCount(
      itemsVisible ? 1 : 0,
    );
  }
}

async function verifyRendererItemsVisible(page: Page) {
  await expect(page.getByRole("status", { name: "Items visible" })).toHaveText(
    "yes",
  );
  await expect(page.getByRole("listitem", { name: "Item 10" })).toBeVisible();
}

async function scrollNestedRenderers(page: Page) {
  const scroller = page.getByRole("region", { name: "Renderer viewport" });
  for (const groupIndex of scrollGroupIndices) {
    await scroller.evaluate((element, scrollTop) => {
      element.scrollTop = scrollTop;
      element.dispatchEvent(new Event("scroll"));
    }, groupIndex * groupSize);
    await expect(
      page.getByRole("listitem", { name: getGroupFirstItemLabel(groupIndex) }),
    ).toBeVisible();
  }
}

async function verifyRendererScrolled(page: Page) {
  const finalGroupIndex = scrollGroupIndices.at(-1) ?? groupCount - 1;
  await expect(
    page.getByRole("listitem", { name: "Item 1", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("listitem", {
      name: getGroupFirstItemLabel(finalGroupIndex),
    }),
  ).toBeVisible();
}

// Fixed-size groups isolate the work of updating nested renderers.
withFramework(import.meta.dirname, async ({ test }) => {
  test("mount nested renderers", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(mountRenderer, {
      verify: verifyRendererMounted,
    });
  });

  test("rerender nested renderers", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(rerenderNestedRenderers, {
      setup: mountRenderer,
      scriptProfile: true,
      profileLimit: 20,
      verify: verifyNestedRenderersUpdated,
    });
  });

  test("toggle renderer items", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(toggleRendererItems, {
      setup: mountRenderer,
      verify: verifyRendererItemsVisible,
    });
  });

  test("scroll nested renderers", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(scrollNestedRenderers, {
      setup: mountRenderer,
      verify: verifyRendererScrolled,
    });
  });
});
