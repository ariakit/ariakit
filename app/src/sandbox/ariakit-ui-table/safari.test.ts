import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";

// Safari 27 reads the scroll of the table in place of the hidden box that finds
// out if scrollbars take room, so each table that scrolled sideways had a thin
// scrollbar. Playwright's WebKit reads the box, so this makes the box overflow.
test("keeps the scrollbar of the system", async () => {
  addStyle(".ui-scroller::before { grid-template: 40px / 40px; }");
  const table = page.getByRole("table", { name: "Components sorted by name" });
  await expect.element(table).toBeVisible();
  // The scroll timeline of the box would start on one of the next frames, and
  // nothing shows that it stays inactive.
  await flushFrames(10);
  const area = table.element().closest(".ui-scroller");
  if (!area) throw new Error("The table has no scroll area");
  // With auto, WebKit would draw the thin scrollbar.
  expect(getComputedStyle(area).scrollbarColor).not.toBe("auto");
});
