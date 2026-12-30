import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getTop(locator: Locator) {
  const box = getBox(locator);
  return Math.round(box.y);
}

function getBottom(locator: Locator) {
  const box = getBox(locator);
  return Math.round(box.y + box.height);
}

test("keeps the head of the table below the main header when the page scrolls", async () => {
  // A short page, so the issues scroll under the main header.
  await page.viewport(1024, 480);
  const table = page.getByRole("table", { name: "Active issues" });
  const head = table.getByRole("row").first();
  const firstIssue = table.getByRole("rowheader", { name: /^Checkout fails/ });
  // At rest, the head sits right above the first group, not pushed over it.
  expect(getBottom(head)).toBe(getTop(table.getByRole("row").nth(1)));
  const headTop = getTop(head);

  await firstIssue.wheel({ delta: { y: 400 } });
  // The first issue scrolls above the head, which stays right below the main
  // header instead of under the header or out of view.
  await expect.poll(() => headTop - getTop(firstIssue)).toBeGreaterThan(0);
  expect(getTop(head)).toBe(headTop);
});
