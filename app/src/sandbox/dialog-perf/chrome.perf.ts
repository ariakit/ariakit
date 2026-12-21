import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("open dialog", async ({ perf }) => {
    await perf.measure(
      (page) =>
        page.getByRole("button", { name: "Open dialog", exact: true }).click(),
      {
        scriptProfile: true,
        verify: (page) =>
          expect(
            page.getByRole("dialog", { name: "Settings", exact: true }),
          ).toBeVisible(),
      },
    );
  });

  test("close dialog", async ({ perf }) => {
    await perf.measure(
      (page) =>
        page.getByRole("button", { name: "Cancel", exact: true }).click(),
      {
        setup: async (page) => {
          await page
            .getByRole("button", { name: "Open dialog", exact: true })
            .click();
          await expect(
            page.getByRole("dialog", { name: "Settings", exact: true }),
          ).toBeVisible();
        },
        verify: (page) =>
          expect(
            page.getByRole("dialog", { name: "Settings", exact: true }),
          ).not.toBeVisible(),
      },
    );
  });
});
