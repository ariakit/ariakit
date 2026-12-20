import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

/**
 * Returns the background color of each matching card, in document order. The
 * stages of two equal colors can round the last digits in different ways.
 */
function getBackgroundColors(cards: Locator) {
  return cards.evaluateAll((elements) =>
    elements.map((element) => {
      const scenario = element.parentElement?.getAttribute("aria-label");
      const surface = element.closest("section")?.getAttribute("aria-label");
      const { backgroundColor } = window.getComputedStyle(element);
      const color = backgroundColor.replace(/[\d.]+(e-?\d+)?/g, (channel) =>
        Number(channel).toFixed(3),
      );
      return `${surface}, ${scenario}: ${color}`;
    }),
  );
}

// Each of the 2 surfaces has a card with each text for each of the 11
// scenarios.
const CARDS = 22;

// Firefox doesn't support if(), so it computes layers with other rules than
// Chrome and Safari.
withFramework(import.meta.dirname, async ({ test }) => {
  // An unset variable made the color stage invalid, so the layer took the
  // canvas color, such as white on a dark surface.
  test("an unset variable keeps the color of the layer", async ({ q }) => {
    await test.expect(q.text("No shift")).toHaveCount(CARDS);
    const colors = await getBackgroundColors(q.text("No shift"));
    await test.expect
      .poll(() => getBackgroundColors(q.text("Unset variable")))
      .toEqual(colors);
  });

  test("a set variable moves the color like a literal value", async ({ q }) => {
    await test.expect(q.text("Literal value")).toHaveCount(CARDS);
    const colors = await getBackgroundColors(q.text("Literal value"));
    await test.expect
      .poll(() => getBackgroundColors(q.text("Set variable")))
      .toEqual(colors);
    // The comparison above also passes where no utility applies.
    const unshiftedColors = await getBackgroundColors(q.text("No shift"));
    for (const [i, color] of colors.entries()) {
      test.expect(color).not.toBe(unshiftedColors[i]);
    }
  });
});
