import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // Each closed popup renders with its content, so extra renders and effects of
  // a closed popup add up when every row of a list has its own.
  test("show a list with closed popups", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page.getByRole("button", { name: "Show orders" }).click();
        await expect(
          page.getByText("Order 100", { exact: true }),
        ).toBeVisible();
      },
      {
        verify: (page) =>
          expect(page.getByRole("button", { name: "Details" })).toHaveCount(
            100,
          ),
      },
    );
  });
});
