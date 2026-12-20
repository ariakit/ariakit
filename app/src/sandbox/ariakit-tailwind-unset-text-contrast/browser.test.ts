import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Each of the 2 surfaces has a card with each text for each of the 18
// scenarios.
const CARDS = 36;

function getColors(label: string) {
  return page
    .getByText(label)
    .elements()
    .map((element) => {
      const scenario = element.parentElement?.getAttribute("aria-label");
      const surface = element.closest("section")?.getAttribute("aria-label");
      const { color, backgroundColor } = getComputedStyle(element);
      return `${surface}, ${scenario}: ${color} on ${backgroundColor}`;
    });
}

// An unset variable gave the text, or a layer with a minimum chroma, the color
// of its parent. The contrast layer turned black or lost its chroma, and a
// lightness limit turned a layer with an offset white.
test("an unset variable keeps the color without the amount", () => {
  const colors = getColors("No amount");
  expect(colors).toHaveLength(CARDS);
  expect(getColors("Unset variable")).toEqual(colors);
});

test("a set variable moves the color like a literal value", () => {
  const colors = getColors("Literal value");
  expect(colors).toHaveLength(CARDS);
  expect(getColors("Set variable")).toEqual(colors);
  // The comparison above also passes where no utility applies.
  const defaultColors = getColors("No amount");
  for (const [i, color] of colors.entries()) {
    expect(color).not.toBe(defaultColors[i]);
  }
});
