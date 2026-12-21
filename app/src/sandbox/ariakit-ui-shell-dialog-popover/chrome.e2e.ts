import { withFramework } from "#app/test-utils/preview.ts";
import {
  largestStyleRecalculation,
  totalStyleRecalculation,
} from "#app/test-utils/style.ts";

// The number of paragraphs in the main area. A style recalculation that
// restyles the main area updates at least this many elements.
const updateCount = 300;

withFramework(import.meta.dirname, async ({ test }) => {
  test("restyles the page once when a modal dialog opens", async ({
    page,
    q,
  }) => {
    // A modal dialog makes the rest of the page inert, which restyles the main
    // area once. If the dialog marked the page again while it opens, each style
    // read in between would restyle the main area again.
    const restyled = await totalStyleRecalculation(page, async () => {
      await q.button("Invite people").click();
      await test.expect(q.dialog("Invite people")).toBeVisible();
    });
    test.expect(restyled).toBeLessThan(updateCount * 2);
  });

  test("opens a popover in place without restyling the main area", async ({
    page,
    q,
  }) => {
    const restyled = await largestStyleRecalculation(page, async () => {
      await q.button("Filters").click();
      await test.expect(q.dialog("Filters")).toBeVisible();
    });
    test.expect(restyled).toBeLessThan(updateCount);
  });
});
