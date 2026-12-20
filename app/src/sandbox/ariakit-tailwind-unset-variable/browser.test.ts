import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Each of the 2 surfaces has a card with each text for each of the 19
// scenarios.
const CARDS = 38;

/**
 * Returns the background color of each card with the label, in document order.
 * The stages of two equal colors can round the last digits in different ways.
 */
function getBackgroundColors(label: string) {
  return page
    .getByText(label)
    .elements()
    .map((element) => {
      const scenario = element.parentElement?.getAttribute("aria-label");
      const surface = element.closest("section")?.getAttribute("aria-label");
      const { backgroundColor } = getComputedStyle(element);
      const color = backgroundColor.replace(/[\d.]+(e-?\d+)?/g, (channel) =>
        Number(channel).toFixed(3),
      );
      return `${surface}, ${scenario}: ${color}`;
    });
}

// An unset variable made the color stage invalid, so the layer took the canvas
// color, such as white on a dark surface. Firefox doesn't support if(), so it
// computes layers with other rules than Chrome and Safari.
// https://github.com/ariakit/ariakit/issues/8925
test("an unset variable keeps the color of the layer", () => {
  const colors = getBackgroundColors("No utility");
  expect(colors).toHaveLength(CARDS);
  expect(getBackgroundColors("Unset variable")).toEqual(colors);
});

// https://github.com/ariakit/ariakit/issues/8925
test("a set variable moves the color like a literal value", () => {
  const colors = getBackgroundColors("Literal value");
  expect(colors).toHaveLength(CARDS);
  expect(getBackgroundColors("Set variable")).toEqual(colors);
  // The comparison above also passes where no utility applies, so the literal
  // value must move each color that a bound or a push doesn't already decide.
  const baseColors = getBackgroundColors("No utility");
  const unmovedCards = colors
    .filter((color, i) => color === baseColors[i])
    .map((color) => color.replace(/:.*/, ""));
  expect(unmovedCards).toEqual([
    "Light surface, Layer with a maximum",
    "Light surface, Layer with a push and a fade",
    "Dark surface, Layer with a minimum",
    "Dark surface, Layer with a push and a fade",
  ]);
});
