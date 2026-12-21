import { withFramework } from "#app/test-utils/preview.ts";
import {
  largestStyleRecalculation,
  totalStyleRecalculation,
} from "#app/test-utils/style.ts";

// The number of paragraphs in the main area. A style recalculation that
// restyles the main area updates at least this many elements.
const updateCount = 300;

withFramework(import.meta.dirname, async ({ test }) => {
  test("restyles the page once when a modal dialog opens", async ({ page }) => {
    // A modal dialog makes the rest of the page inert, which restyles the main
    // area once. If the dialog marked the page again while it opens, each style
    // read in between would restyle the main area again.
    const restyled = await totalStyleRecalculation(page, async () => {
      await page
        .getByRole("button", { name: "Invite people", exact: true })
        .click();
      await test
        .expect(
          page.getByRole("dialog", { name: "Invite people", exact: true }),
        )
        .toBeVisible();
    });
    test.expect(restyled).toBeLessThan(updateCount * 2);
  });

  test("opens a popover in place without restyling the main area", async ({
    page,
  }) => {
    const restyled = await largestStyleRecalculation(page, async () => {
      await page.getByRole("button", { name: "Filters", exact: true }).click();
      await test
        .expect(page.getByRole("dialog", { name: "Filters", exact: true }))
        .toBeVisible();
    });
    test.expect(restyled).toBeLessThan(updateCount);
  });
});
