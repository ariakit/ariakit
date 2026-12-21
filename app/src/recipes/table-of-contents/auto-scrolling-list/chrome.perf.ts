import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { expectTocBarStill } from "#app/test-utils/toc.ts";

// Every other release from the second one, so each step moves the sections on
// screen and the bar glides again. Later headings can't reach the activation
// line before the end of the page.
const minors = Array.from({ length: 7 }, (_, index) => 22 - index * 2);

function getNav(page: Page) {
  return page.getByRole("navigation", { name: "Releases" });
}

// https://github.com/ariakit/ariakit/issues/8141
withFramework(import.meta.dirname, async ({ test }) => {
  test(
    "scroll through the releases of a long table of contents",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(
        async (page) => {
          for (const minor of minors) {
            await page.evaluate((id) => {
              document.getElementById(id)?.scrollIntoView({ block: "start" });
            }, `version-2-${minor}`);
            const link = getNav(page).getByRole("link", {
              name: `Version 2.${minor}.0`,
            });
            await expect(link).toHaveAttribute("aria-current", "location");
            await expectTocBarStill(page, getNav(page));
          }
        },
        {
          setup: async (page) => {
            await page.setViewportSize({ width: 1280, height: 800 });
            await expect(getNav(page)).toBeVisible();
            await expectTocBarStill(page, getNav(page));
          },
          verify: async (page) => {
            const link = getNav(page).getByRole("link", {
              name: "Version 2.10.0",
            });
            await expect(link).toHaveAttribute("aria-current", "location");
          },
        },
      );
    },
  );
});
