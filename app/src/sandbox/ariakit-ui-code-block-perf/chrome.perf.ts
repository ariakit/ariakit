import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// The lightness of a computed lch() or oklch() color, from 0 to 100.
function getLightness(locator: Locator) {
  return locator.evaluate((element) => {
    const color = getComputedStyle(element).color;
    const value = Number.parseFloat(color.replace(/^[a-z]+\(/, ""));
    return color.startsWith("oklch(") && value <= 1 ? value * 100 : value;
  });
}

function getKeyword(page: Page, title: string) {
  return page
    .getByRole("region", { name: title, exact: true })
    .getByText("export", { exact: true })
    .first();
}

withFramework(import.meta.dirname, async ({ test }) => {
  // Every token adapts its theme color to the layer of its line, so a layer
  // switch restyles every token of the block.
  test("switch the layer of a code block", async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page
          .getByRole("button", { name: "Light layer", exact: true })
          .click();
        await expect(
          page.getByRole("button", { name: "Light layer", exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        // Tokens on a light layer get dark colors.
        await expect
          .poll(() => getLightness(getKeyword(page, "format-price.ts")))
          .toBeLessThan(50);
      },
      {
        setup: async (page) => {
          await page.setViewportSize({ width: 1280, height: 800 });
          await expect
            .poll(() => getLightness(getKeyword(page, "format-price.ts")))
            .toBeGreaterThan(50);
        },
      },
    );
  });

  // A file that loads on demand, or a tab panel that renders when selected,
  // styles all its tokens at once.
  test("insert a code block with 1,000 tokens", async ({ perf }) => {
    await perf.measure(
      async (page) => {
        await page
          .getByRole("button", { name: "Insert a file", exact: true })
          .click();
        await expect(
          page.getByRole("region", { name: "inserted.ts", exact: true }),
        ).toBeVisible();
        await expect
          .poll(() => getLightness(getKeyword(page, "inserted.ts")))
          .toBeGreaterThan(50);
      },
      {
        setup: async (page) => {
          await page.setViewportSize({ width: 1280, height: 800 });
          await expect(
            page.getByRole("region", { name: "format-price.ts", exact: true }),
          ).toBeVisible();
        },
        verify: (page) =>
          expect(
            page
              .getByRole("region", { name: "inserted.ts", exact: true })
              .getByText("formatPrice29", { exact: true }),
          ).toBeAttached(),
      },
    );
  });
});
