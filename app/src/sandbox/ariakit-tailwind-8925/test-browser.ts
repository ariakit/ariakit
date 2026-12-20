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

// Each surface has a card with each text for each of the 8 scenarios.
const CARDS = 16;

// Firefox doesn't support if(), so it computes the offsets with other rules
// than Chrome and Safari.
withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8925
  test("an unset offset variable keeps the color of the layer", async ({
    q,
  }) => {
    await test.expect(q.text("No offset")).toHaveCount(CARDS);
    const colors = await getBackgroundColors(q.text("No offset"));
    await test.expect
      .poll(() => getBackgroundColors(q.text("Unset variable")))
      .toEqual(colors);
  });

  // https://github.com/ariakit/ariakit/issues/8925
  test("a set offset variable moves the color like a literal value", async ({
    q,
  }) => {
    await test.expect(q.text("Literal value")).toHaveCount(CARDS);
    const colors = await getBackgroundColors(q.text("Literal value"));
    await test.expect
      .poll(() => getBackgroundColors(q.text("Set variable")))
      .toEqual(colors);
    // The comparison above also passes where no offset applies.
    test
      .expect(colors)
      .not.toEqual(await getBackgroundColors(q.text("No offset")));
  });
});
