import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Each surface has a card with each text for each of the 8 scenarios.
const CARDS = 16;

// Equal colors can round the last digits differently at each stage.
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

// Firefox uses different rules for offsets because it lacks CSS if() support.
// https://github.com/ariakit/ariakit/issues/8925
test("an unset offset variable keeps the color of the layer", () => {
  const colors = getBackgroundColors("No offset");
  expect(colors).toHaveLength(CARDS);
  expect(getBackgroundColors("Unset variable")).toEqual(colors);
});

// https://github.com/ariakit/ariakit/issues/8925
test("a set offset variable moves the color like a literal value", () => {
  const colors = getBackgroundColors("Literal value");
  expect(colors).toHaveLength(CARDS);
  expect(getBackgroundColors("Set variable")).toEqual(colors);
  // The comparison above also passes where no offset applies.
  expect(colors).not.toEqual(getBackgroundColors("No offset"));
});
