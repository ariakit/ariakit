import type { query } from "@ariakit/test/playwright";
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

type Query = ReturnType<typeof query>;

function getGroupFirstItemLabel(groupIndex: number) {
  return `Item ${groupIndex * itemsPerGroup + 1}`;
}

async function verifyRendererMounted(q: Query) {
  await expect(q.listitem("Item 10")).toBeVisible();
}

async function mountRenderer(q: Query) {
  await q.button("Mount nested renderers").click();
  await verifyRendererMounted(q);
}

async function rerenderNestedRenderers(q: Query) {
  const updateButton = q.button("Rerender nested renderers");
  for (let index = 0; index < updateCount; index += 1) {
    await updateButton.click();
  }
  await expect(q.status("Updates")).toHaveText(String(updateCount));
  await expect(q.listitem("Item 10")).toHaveAttribute(
    "data-update",
    String(updateCount),
  );
}

async function verifyNestedRenderersUpdated(q: Query) {
  await expect(q.status("Updates")).toHaveText(String(updateCount));
  await expect(q.listitem("Item 10")).toHaveAttribute(
    "data-update",
    String(updateCount),
  );
}

async function toggleRendererItems(q: Query) {
  const toggleButton = q.button("Toggle renderer items");
  for (let index = 0; index < toggleCount; index += 1) {
    const itemsVisible = index % 2 === 1;
    await toggleButton.click();
    await expect(q.status("Items visible")).toHaveText(
      itemsVisible ? "yes" : "no",
    );
    await expect(q.listitem("Item 10")).toHaveCount(itemsVisible ? 1 : 0);
  }
}

async function verifyRendererItemsVisible(q: Query) {
  await expect(q.status("Items visible")).toHaveText("yes");
  await expect(q.listitem("Item 10")).toBeVisible();
}

async function scrollNestedRenderers(q: Query) {
  const scroller = q.region("Renderer viewport");
  for (const groupIndex of scrollGroupIndices) {
    await scroller.evaluate((element, scrollTop) => {
      element.scrollTop = scrollTop;
      element.dispatchEvent(new Event("scroll"));
    }, groupIndex * groupSize);
    await expect(q.listitem(getGroupFirstItemLabel(groupIndex))).toBeVisible();
  }
}

async function verifyRendererScrolled(q: Query) {
  const finalGroupIndex = scrollGroupIndices.at(-1) ?? groupCount - 1;
  await expect(q.listitem("Item 1")).toHaveCount(0);
  await expect(
    q.listitem(getGroupFirstItemLabel(finalGroupIndex)),
  ).toBeVisible();
}

// Fixed-size groups isolate the work of updating nested renderers.
withFramework(import.meta.dirname, async ({ test }) => {
  test("mount nested renderers", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(({ q }) => mountRenderer(q), {
      verify: ({ q }) => verifyRendererMounted(q),
    });
  });

  test("rerender nested renderers", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(({ q }) => rerenderNestedRenderers(q), {
      setup: ({ q }) => mountRenderer(q),
      scriptProfile: true,
      profileLimit: 20,
      verify: ({ q }) => verifyNestedRenderersUpdated(q),
    });
  });

  test("toggle renderer items", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(({ q }) => toggleRendererItems(q), {
      setup: ({ q }) => mountRenderer(q),
      verify: ({ q }) => verifyRendererItemsVisible(q),
    });
  });

  test("scroll nested renderers", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(({ q }) => scrollNestedRenderers(q), {
      setup: ({ q }) => mountRenderer(q),
      verify: ({ q }) => verifyRendererScrolled(q),
    });
  });
});
