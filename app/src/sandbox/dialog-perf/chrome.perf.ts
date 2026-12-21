import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// Opening and closing make the large tree outside the dialog inert and active.
withFramework(import.meta.dirname, async ({ test }) => {
  test("open dialog", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      (page) => page.getByRole("button", { name: "Open dialog" }).click(),
      {
        scriptProfile: true,
        verify: (page) =>
          expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible(),
      },
    );
  });

  test("close dialog", { tag: "@ci" }, async ({ perf }) => {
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
