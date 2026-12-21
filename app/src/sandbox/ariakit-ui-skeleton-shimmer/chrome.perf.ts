import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function expectLoaded(page: Page) {
  await expect(page.getByRole("region", { name: "People" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(page.getByText("Person 24")).toBeVisible();
}

// https://github.com/ariakit/ariakit/issues/8015
withFramework(import.meta.dirname, async ({ test }) => {
  test(
    "reload a grid of shimmering placeholders",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(
        async (page) => {
          await page.getByRole("button", { name: "Reload" }).click();
          // The placeholders animate until the simulated request resolves, so
          // the measurement ends when the content replaces them.
          await expectLoaded(page);
        },
        {
          setup: expectLoaded,
          verify: expectLoaded,
        },
      );
    },
  );
});
