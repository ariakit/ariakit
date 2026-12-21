import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function setup(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("tab", { name: "Support" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tabpanel", { name: "Support" })).toBeVisible();
}

async function selectTab(page: Page, name: string) {
  await page.getByRole("tab", { name }).click();
  await expect(page.getByRole("tab", { name })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tabpanel", { name })).toBeVisible();
}

withFramework(import.meta.dirname, async ({ test }) => {
  // The pointer crosses the tabs on its way to one, so each tab that it enters
  // pays this cost.
  test("hover a tab", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page.getByRole("tab", { name: "Onboarding" }).hover();
        // The separator before a hovered tab hides.
        await expect(
          page
            .getByRole("tab", { name: "Onboarding" })
            .locator("xpath=preceding-sibling::*[1]"),
        ).toHaveCSS("opacity", "0");
      },
      { setup },
    );
  });

  test("select the next tab", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure((page) => selectTab(page, "Sales"), {
      setup,
      verify: (page) =>
        expect(page.getByRole("tabpanel", { name: "Support" })).toBeHidden(),
    });
  });

  // The selected box travels over every tab, so its window shows a copy of each
  // one.
  test("select the last tab", { tag: "@ci" }, async ({ perf }) => {
    await perf.measure((page) => selectTab(page, "Recruiting"), {
      setup,
      verify: (page) =>
        expect(page.getByRole("tabpanel", { name: "Support" })).toBeHidden(),
    });
  });
});
