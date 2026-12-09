import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// Cells round their size with calc-size(). Chrome has it, and so does the
// WebKit build of the Safari project, though Safari releases don't have it yet.
// Without it, as in Firefox, cells hug their content, so these tests run only
// in Chrome and Safari.

// The module and the gutter of the pattern around an element, and the box of
// its grid of cells. Neither has an accessible state, so they're read from the
// styles of the pattern.
function getGrid(element: Locator) {
  return element.evaluate((node) => {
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
  });
}

async function getBox(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element has no box");
  return box;
}

withFramework(import.meta.dirname, async ({ test, query }) => {
  // A card that widens keeps its text in place, and only the faint lines and
  // the extent of its surface change, below the threshold of a visual diff, so
  // the page capture can't show it.
  test("keeps cards with columns at their width in a row", async ({ q }) => {
    const example = query(q.article("Cards in a row"));
    const even = example.list("Plans on six columns");
    const odd = example.list("Plans on five columns");
    await test.expect(query(even).listitem()).toHaveCount(3);
    await test.expect(query(odd).listitem()).toHaveCount(3);
    const grid = await getGrid(even);
    const evenCards = await Promise.all(
      (await query(even).listitem().all()).map(getBox),
    );
    const oddCards = await Promise.all(
      (await query(odd).listitem().all()).map(getBox),
    );
    for (const card of evenCards) {
      test.expect(card.width).toBeCloseTo(6 * grid.module - grid.gutter, 1);
    }
    // Five columns three times is an odd number of modules, so the spare module
    // stays after the last card instead of widening it.
    for (const card of oddCards) {
      test.expect(card.width).toBeCloseTo(5 * grid.module - grid.gutter, 1);
    }
    // Six columns three times is even, so the cards center on the grid.
    const first = evenCards[0];
    const last = evenCards.at(-1);
    if (!first || !last) throw new Error("The row has no cards");
    const before = first.x - grid.left;
    const after = grid.right - (last.x + last.width);
    test.expect(Math.abs(before - after)).toBeLessThan(0.5);
  });
});
