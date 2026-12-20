import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Cells round their size with calc-size(). Chrome has it, and so does the
// WebKit build of the Safari project, though Safari releases don't have it yet.
// Without it, as in Firefox, cells hug their content, so these tests run only
// in Chrome and Safari.

// The module and the gutter of the pattern around an element, and the box of
// its grid of cells. Neither has an accessible state, so they're read from the
// styles of the pattern.
function getGrid(element: Locator) {
  const node = element.element();
  const pattern = node.closest(".ui-pattern");
  const grid = node.closest(".ui-pattern-cells");
  if (!pattern || !grid) throw new Error("The element has no pattern cells");
  const style = getComputedStyle(pattern);
  const box = grid.getBoundingClientRect();
  return {
    module: Number.parseFloat(style.getPropertyValue("--pattern-size")),
    gutter: Number.parseFloat(style.getPropertyValue("--pattern-gutter")),
    left: box.left,
    right: box.right,
  };
}

// A card that widens keeps its text in place, and only the faint lines and the
// extent of its surface change, below the threshold of a visual diff, so the
// page capture can't show it.
test("keeps cards with columns at their width in a row", async () => {
  const example = page.getByRole("article", { name: "Cards in a row" });
  const even = example.getByRole("list", { name: "Plans on six columns" });
  const odd = example.getByRole("list", { name: "Plans on five columns" });
  await expect.element(even.getByRole("listitem")).toHaveLength(3);
  await expect.element(odd.getByRole("listitem")).toHaveLength(3);
  const grid = getGrid(even);
  const evenCards = even
    .getByRole("listitem")
    .elements()
    .map((card) => card.getBoundingClientRect());
  const oddCards = odd
    .getByRole("listitem")
    .elements()
    .map((card) => card.getBoundingClientRect());
  for (const card of evenCards) {
    expect(card.width).toBeCloseTo(6 * grid.module - grid.gutter, 1);
  }
  // Five columns three times is an odd number of modules, so the spare module
  // stays after the last card instead of widening it.
  for (const card of oddCards) {
    expect(card.width).toBeCloseTo(5 * grid.module - grid.gutter, 1);
  }
  // Six columns three times is even, so the cards center on the grid.
  const first = evenCards[0];
  const last = evenCards.at(-1);
  if (!first || !last) throw new Error("The row has no cards");
  const before = first.x - grid.left;
  const after = grid.right - (last.x + last.width);
  expect(Math.abs(before - after)).toBeLessThan(0.5);
});
