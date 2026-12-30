import { beforeEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

const table = page.getByRole("table", { name: "Billable usage" });

beforeEach(() => page.viewport(1280, 800));

test("scrolls the header away and keeps the billing links at the top of the page", async () => {
  const header = page.getByRole("banner");
  // The header in main has no role of its own, so the test finds it by its
  // element.
  const mainHeader = page.getByRole("main").getByCss("header");
  await expect
    .element(page.getByRole("navigation", { name: "Billing" }))
    .toBeVisible();
  const headerBox = getBox(header);
  // At rest, the main header starts where the header ends.
  expect(getBox(mainHeader).y).toBeCloseTo(headerBox.y + headerBox.height, 0);
  await table.wheel({ delta: { y: 600 } });
  await expect.element(header).not.toBeInViewport();
  // The main header sticks at the top of the page, not below the room of a
  // header that is no longer there.
  await expect.poll(() => getBox(mainHeader).y).toBeCloseTo(0, 0);
});

test("scrolls the header back into view when it gets focus", async () => {
  const header = page.getByRole("banner");
  const mainHeader = page.getByRole("main").getByCss("header");
  await table.wheel({ delta: { y: 600 } });
  await expect.element(header).not.toBeInViewport();
  // The sidebar is sticky, so its last link is still in view, and the header is
  // next in the tab order.
  page.getByRole("link", { name: "Settings" }).element().focus();
  await userEvent.tab();
  // Safari skips links on Tab by default, so the focus lands on the breadcrumb
  // link or on the first button, depending on the engine.
  const focused = header.getByCss(":focus");
  await expect.element(focused).toBeInViewport({ ratio: 1 });
  // The sticky main header is below the focused control, not over it.
  await expect
    .poll(() => {
      const control = getBox(focused);
      const bar = getBox(mainHeader);
      return bar.y - (control.y + control.height);
    })
    .toBeGreaterThanOrEqual(0);
});

test("shows a fragment target right below the main header", async () => {
  const mainHeader = page.getByRole("main").getByCss("header");
  const headerBox = getBox(page.getByRole("banner"));
  await page.getByRole("link", { name: "compute" }).click();
  await expect.poll(() => location.href).toMatch(/#usage-compute$/);
  await expect.element(page.getByRole("banner")).not.toBeInViewport();
  // The link targets the header of a row group.
  const target = page.getByText("Compute");
  await expect.element(target).toHaveAttribute("scope", "rowgroup");
  // The target clears the main header, and no room is left for the header that
  // scrolled away.
  await expect
    .poll(() => {
      const cell = getBox(target);
      const bar = getBox(mainHeader);
      return cell.y - (bar.y + bar.height);
    })
    .toBeGreaterThanOrEqual(0);
  const cell = getBox(target);
  const bar = getBox(mainHeader);
  expect(cell.y - (bar.y + bar.height)).toBeLessThan(headerBox.height);
});
