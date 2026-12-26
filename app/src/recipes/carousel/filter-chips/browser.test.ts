import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getRow() {
  return page.getByCss("[data-scroller-overflow]");
}

// https://github.com/ariakit/ariakit/issues/8757
test("moves focus from the page to the first chip", async () => {
  // Firefox makes the row a tab stop only while it can scroll.
  await expect.element(getRow()).toHaveAttribute("data-scroller-overflow", "x");
  await userEvent.tab();
  await expect
    .element(page.getByRole("checkbox", { name: "Design" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8757
test("keeps focus off the row after a press between chips", async () => {
  const row = getRow();
  await expect.element(row).toHaveAttribute("tabindex", "-1");
  const [first, second] = row.getByCss("label").all();
  if (!first || !second) throw new Error("Missing chips");
  const rowBox = getBox(row);
  const firstBox = getBox(first);
  const gap = getBox(second).left - firstBox.right;
  expect(gap).toBeGreaterThan(2);
  await row.click({
    position: {
      x: firstBox.right + gap / 2 - rowBox.left,
      y: rowBox.height / 2,
    },
  });
  await expect.element(row).not.toHaveFocus();
  await expect
    .element(page.getByRole("checkbox", { name: "Design" }))
    .not.toBeChecked();
});
