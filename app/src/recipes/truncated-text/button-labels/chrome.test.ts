import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

const LONG_SEARCH = "invoices from Northwind Traders paid after the due date";

test("shows the full label on keyboard focus only while it is cut off", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "invoices", exact: true }))
    .toHaveFocus();
  // Keyboard focus shows a tooltip in the commit after the focus, and no state
  // tracks a tooltip that stays closed, so cross the frames that would render
  // it.
  await flushFrames();
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: LONG_SEARCH }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: LONG_SEARCH }))
    .toBeVisible();
});
