import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

function getSidebar(page: Page) {
  return page.getByRole("navigation", { name: "Documentation" });
}

// A sidebar fold can restyle the centered bars and the whole main column.
withFramework(import.meta.dirname, async ({ test }) => {
  test("close a sidebar", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page.getByRole("button", { name: "Toggle sidebar" }).click();
        // The panel leaves the accessibility tree when the fold ends.
        await expect(getSidebar(page)).toBeHidden();
      },
      {
        setup: async (page) => {
          await page.setViewportSize({ width: 1280, height: 800 });
          await expect(getSidebar(page)).toBeVisible();
        },
        verify: (page) => expect(getSidebar(page)).toBeHidden(),
      },
    );
  });

  test("open a sidebar", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page.getByRole("button", { name: "Toggle sidebar" }).click();
        // The panel enters the accessibility tree on the first frame of the
        // fold. The column reaches its width when the fold ends.
        await expect(getSidebar(page).locator("..")).toHaveCSS(
          "width",
          "320px",
        );
      },
      {
        setup: async (page) => {
          await page.setViewportSize({ width: 1280, height: 800 });
          await page.getByRole("button", { name: "Toggle sidebar" }).click();
          await expect(getSidebar(page)).toBeHidden();
        },
        verify: (page) => expect(getSidebar(page)).toBeVisible(),
      },
    );
  });
});
