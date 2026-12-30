import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const orderCount = 200;
const visibleRowCount = 10;
const sweepCount = 4;

const pointsByPage = new WeakMap<Page, Array<{ x: number; y: number }>>();

function getRow(page: Page, order: number) {
  const table = page.getByRole("table", { name: "Orders" });
  return table.getByRole("row", { name: `Order ${order} ` });
}

async function showOrders(page: Page) {
  await page.getByRole("button", { name: "Show orders" }).click();
}

async function verifyOrders(page: Page) {
  const table = page.getByRole("table", { name: "Orders" });
  await expect(table.getByRole("row")).toHaveCount(orderCount + 1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

// Finds the points before the measurement, because each query takes time in the
// page. In each row, the pointer crosses the buttons, and then the text, which
// has no tooltip.
async function setupPointer(page: Page) {
  await showOrders(page);
  await verifyOrders(page);
  const points = await page
    .getByRole("table", { name: "Orders" })
    .evaluate((table, count) => {
      const rows = Array.from(table.querySelectorAll("tbody tr"));
      return rows.slice(0, count).flatMap((row) => {
        const buttons = row.querySelectorAll("[data-tooltip]");
        const cells = Array.from(row.querySelectorAll("td")).slice(0, 2);
        return [...buttons, ...cells].map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return { x: x + width / 2, y: y + height / 2 };
        });
      });
    }, visibleRowCount);
  pointsByPage.set(page, points);
  await page.mouse.move(1, 1);
  await page.mouse.move(2, 2);
}

async function movePointerAcrossRows(page: Page) {
  const points = pointsByPage.get(page) ?? [];
  for (let index = 0; index < sweepCount; index++) {
    for (const { x, y } of points) {
      await page.mouse.move(x, y);
    }
  }
}

async function verifyPointer(page: Page) {
  // The pointer never rests on a button, so no tooltip shows.
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  const cell = getRow(page, visibleRowCount).getByRole("cell").nth(1);
  await expect
    .poll(() => cell.evaluate((element) => element.matches(":hover")))
    .toBe(true);
}

withFramework(import.meta.dirname, async ({ test }) => {
  // Each closed popover renders its content and arrow, so work that a closed
  // popover repeats, such as a style update, adds up here.
  test(
    "show a table with closed popovers",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(showOrders, { verify: verifyOrders });
    },
  );

  // Work that each tooltip anchor does whenever the pointer leaves an element,
  // such as in a listener on the document, adds up here.
  test(
    "move the pointer across a table with a shared tooltip",
    { tag: "@ci" },
    async ({ perf }) => {
      await perf.measure(movePointerAcrossRows, {
        setup: setupPointer,
        verify: verifyPointer,
      });
    },
  );
});
