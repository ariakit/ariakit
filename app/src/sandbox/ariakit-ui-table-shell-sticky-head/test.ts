import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";

function getTop(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  return Math.round(box.top);
}

function getBottom(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  return Math.round(box.bottom);
}

test("sticks the head to the top of its scroller in a shell", async () => {
  const table = page.getByRole("table", { name: "Reports" });
  const head = table.getByRole("row").first();
  const firstReport = table.getByRole("rowheader", { name: "Weekly orders" });
  // At rest, the head sits right above the first row, not one shell header
  // height lower, over the rows.
  expect(getBottom(head)).toBe(getTop(firstReport));
  const headTop = getTop(head);

  // The rows scroll inside the scroller, under the head.
  await firstReport.hover();
  await commands.wheel(0, 120);
  await expect.poll(() => getTop(firstReport)).toBeLessThan(headTop);
  expect(getTop(head)).toBe(headTop);
});

test("sticks the foot to the bottom of its scroller in a shell with a sticky footer", async () => {
  const table = page.getByRole("table", { name: "Reports" });
  const foot = table.getByRole("row").last();
  const lastReport = table.getByRole("rowheader", { name: "Store traffic" });

  // At the end of the rows, the last report sits right above the foot, not
  // under a foot that is one shell footer height higher.
  await table.getByRole("rowheader", { name: "Weekly orders" }).hover();
  await commands.wheel(0, 2000);
  await expect.poll(() => getTop(foot) - getBottom(lastReport)).toBe(0);
});
