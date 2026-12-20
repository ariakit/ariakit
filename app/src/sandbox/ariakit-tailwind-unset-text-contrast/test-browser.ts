import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

/**
 * Returns the text and background colors of each matching card, in document
 * order.
 */
function getColors(cards: Locator) {
  return cards.evaluateAll((elements) =>
    elements.map((element) => {
      const scenario = element.parentElement?.getAttribute("aria-label");
      const surface = element.closest("section")?.getAttribute("aria-label");
      const { color, backgroundColor } = window.getComputedStyle(element);
      return `${surface}, ${scenario}: ${color} on ${backgroundColor}`;
    }),
  );
}

// Each of the 2 surfaces has a card with each text for each of the 18
// scenarios.
const CARDS = 36;

// Firefox doesn't support if(), so it computes these colors with other rules
// than Chrome and Safari.
withFramework(import.meta.dirname, async ({ test }) => {
  // An unset variable gave the text, or a layer with a minimum chroma, the
  // color of its parent. The contrast layer turned black or lost its chroma,
  // and a lightness limit turned a layer with an offset white.
  test("an unset variable keeps the color without the amount", async ({
    q,
  }) => {
    await test.expect(q.text("No amount")).toHaveCount(CARDS);
    const colors = await getColors(q.text("No amount"));
    await test.expect
      .poll(() => getColors(q.text("Unset variable")))
      .toEqual(colors);
  });

  test("a set variable moves the color like a literal value", async ({ q }) => {
    await test.expect(q.text("Literal value")).toHaveCount(CARDS);
    const colors = await getColors(q.text("Literal value"));
    await test.expect
      .poll(() => getColors(q.text("Set variable")))
      .toEqual(colors);
    // The comparison above also passes where no utility applies.
    const defaultColors = await getColors(q.text("No amount"));
    for (const [i, color] of colors.entries()) {
      test.expect(color).not.toBe(defaultColors[i]);
    }
  });
});
