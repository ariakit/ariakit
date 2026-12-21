import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("open dialog", async ({ perf }) => {
    await perf.measure(
      (page) => page.getByRole("button", { name: "Open dialog" }).click(),
      {
        scriptProfile: true,
        verify: (page) =>
          expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible(),
      },
    );
  });

  test("close dialog", async ({ perf }) => {
    await perf.measure(
      (page) => page.getByRole("button", { name: "Cancel" }).click(),
      {
        setup: async (page) => {
          await page.getByRole("button", { name: "Open dialog" }).click();
          await expect(
            page.getByRole("dialog", { name: "Settings" }),
          ).toBeVisible();
        },
        verify: (page) =>
          expect(
            page.getByRole("dialog", { name: "Settings" }),
          ).not.toBeVisible(),
      },
    );
  });
});
