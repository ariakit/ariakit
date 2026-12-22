import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const taskCount = 100;

async function showTasks(page: Page) {
  await page.getByRole("button", { name: "Show tasks" }).click();
}

async function verifyTasksShown(page: Page) {
  await expect(
    page.getByRole("button", { name: /^Actions for Task/ }),
  ).toHaveCount(taskCount);
  await expect(page.getByRole("menu")).toHaveCount(0);
}

// Closed menus stay in the page by default, so each extra render of a menu
// while it mounts is repeated for each row.
withFramework(import.meta.dirname, async ({ test }) => {
  test("mount many closed menus", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(showTasks, {
      verify: verifyTasksShown,
    });
  });
});
