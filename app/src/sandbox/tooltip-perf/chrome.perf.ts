import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const moveCount = 121;

interface ToolbarCase {
  label: string;
  hasTooltip: boolean;
}

const independentTooltips = {
  label: "Independent tooltips",
  hasTooltip: true,
} satisfies ToolbarCase;

const sharedTooltip = {
  label: "Shared tooltip",
  hasTooltip: true,
} satisfies ToolbarCase;

const noTooltips = {
  label: "No tooltips",
  hasTooltip: false,
} satisfies ToolbarCase;

function getToolbar(page: Page, toolbarCase: ToolbarCase) {
  return page.getByRole("toolbar", { name: toolbarCase.label });
}

function getItem(page: Page, toolbarCase: ToolbarCase, name: string) {
  const toolbar = getToolbar(page, toolbarCase);
  return toolbar.getByRole("button", { name });
}

function getTooltip(page: Page, toolbarCase: ToolbarCase, item: string) {
  return page.getByRole("tooltip", { name: `${toolbarCase.label}: ${item}` });
}

async function setupToolbar(page: Page, toolbarCase: ToolbarCase) {
  const toolbar = getToolbar(page, toolbarCase);
  const firstItem = getItem(page, toolbarCase, "Tool 1");
  await firstItem.focus();
  await page.keyboard.press("ArrowRight");
  await expect(getItem(page, toolbarCase, "Tool 2")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(getItem(page, toolbarCase, "Tool 3")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(firstItem).toBeFocused();
  if (toolbarCase.hasTooltip) {
    await expect(getTooltip(page, toolbarCase, "Tool 1")).toBeVisible();
  }
  await toolbar.evaluate((element, expectedMoveCount) => {
    const items = Array.from(element.querySelectorAll("button"));
    // Setup ends on the first item, so measured moves must repeat 2 → 3 → 1.
    const expectedItems = [items[1], items[2], items[0]];
    let actualMoveCount = 0;
    let valid = true;
    element.addEventListener("focusin", (event) => {
      if (!valid) return;
      const expectedItem =
        expectedItems[actualMoveCount % expectedItems.length];
      actualMoveCount += 1;
      if (
        event.target !== expectedItem ||
        actualMoveCount > expectedMoveCount
      ) {
        valid = false;
        element.setAttribute("data-move-count", "invalid");
        return;
      }
      if (actualMoveCount === expectedMoveCount) {
        element.setAttribute("data-move-count", String(actualMoveCount));
      }
    });
  }, moveCount);
}

async function moveAcrossItems(page: Page) {
  for (let index = 0; index < moveCount; index++) {
    await page.keyboard.press("ArrowRight");
  }
}

async function verifyMovedAcrossItems(page: Page, toolbarCase: ToolbarCase) {
  const toolbar = getToolbar(page, toolbarCase);
  await expect(toolbar).toHaveAttribute("data-move-count", String(moveCount));
  await expect(getItem(page, toolbarCase, "Tool 2")).toBeFocused();
  if (toolbarCase.hasTooltip) {
    await expect(getTooltip(page, toolbarCase, "Tool 2")).toBeVisible();
  }
  await expect(page.getByRole("tooltip")).toHaveCount(
    toolbarCase.hasTooltip ? 1 : 0,
  );
}

async function showFiles(page: Page) {
  await page.getByRole("button", { name: "Show files" }).click();
}

async function verifyFiles(page: Page) {
  const list = page.getByRole("list", { name: "Files" });
  await expect(list.getByRole("button")).toHaveCount(200);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
}

// https://github.com/ariakit/ariakit/issues/4428
withFramework(import.meta.dirname, async ({ test }) => {
  test(
    "move across items with independent tooltips",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(moveAcrossItems, {
        scriptProfile: true,
        profileLimit: 20,
        setup: (page) => setupToolbar(page, independentTooltips),
        verify: (page) => verifyMovedAcrossItems(page, independentTooltips),
      });
    },
  );

  test(
    "move across items with a shared tooltip",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(moveAcrossItems, {
        setup: (page) => setupToolbar(page, sharedTooltip),
        verify: (page) => verifyMovedAcrossItems(page, sharedTooltip),
      });
    },
  );

  // Most tooltips on a page never show, so work that each closed tooltip does
  // when it renders, such as creating a portal, adds up here.
  test(
    "show a list with a tooltip for each button",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(showFiles, { verify: verifyFiles });
    },
  );

  // The plain toolbar isolates the cost of moving focus during local profiling.
  test("move across items without tooltips", async ({ perf }) => {
    await perf.measure(moveAcrossItems, {
      setup: (page) => setupToolbar(page, noTooltips),
      verify: (page) => verifyMovedAcrossItems(page, noTooltips),
    });
  });
});
