import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Each of the 2 surfaces has a card with each text for each of the 23
// scenarios.
const CARDS = 46;

function getColors(label: string) {
  return page
    .getByText(label)
    .elements()
    .map((element) => {
      const scenario = element.parentElement?.getAttribute("aria-label");
      const surface = element.closest("section")?.getAttribute("aria-label");
      const { borderTopColor, boxShadow, outlineColor } =
        getComputedStyle(element);
      return `${surface}, ${scenario}: border ${borderTopColor}, ring ${boxShadow}, outline ${outlineColor}`;
    });
}

// An unset variable gave the edge the neutral color of its layer, and an unset
// push or alpha also made it black on a dark surface. The outline turned black,
// or lost its chroma or hue.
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
