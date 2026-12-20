import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getPartOffsets } from "#app/test-utils/browser/rolling-number.ts";

const terms = ["שינוי", "יתרה", "מחיר בדולרים", "Total in pounds"];

/** Expects each part of a number to lie under its characters in the text. */
function expectPartsOverText(number: Locator) {
  const parts = getPartOffsets(number);
  expect(parts.length).toBeGreaterThan(0);
  for (const { text, offset, offsetY } of parts) {
    expect(Math.abs(offset), text).toBeLessThan(1.5);
    expect(Math.abs(offsetY), text).toBeLessThan(1.5);
  }
  return parts;
}

for (const [index, term] of terms.entries()) {
  test(`shows each part over its text: ${term}`, async () => {
    // Each term comes right before its definition.
    await expect
      .element(page.getByRole("term").nth(index))
      .toHaveTextContent(term);
    const number = page
      .getByRole("definition")
      .nth(index)
      .getByCss(".ui-rolling-number");
    expectPartsOverText(number);
  });
}

test("shows each part over its text in an indented paragraph", () => {
  const number = page
    .getByRole("article", { name: "Number in an indented paragraph" })
    .getByCss(".ui-rolling-number");
  const parts = expectPartsOverText(number);
  expect(parts.map(({ text }) => text)).toEqual(["1", ",", "2", "9", "9"]);
});

test("shows each part over its text in a number with its own box", async () => {
  const numbers = page
    .getByRole("article", { name: "Numbers with their own box" })
    .getByCss(".ui-rolling-number");
  await expect.element(numbers).toHaveLength(4);
  for (const number of numbers.all()) {
    expectPartsOverText(number);
  }
});

test("shows the brackets of a negative amount with hanging punctuation", () => {
  const number = page
    .getByRole("article", { name: "Numbers in styled text" })
    .getByCss(".ui-rolling-number")
    .last();
  const parts = expectPartsOverText(number);
  expect(parts.map(({ text }) => text).join("")).toBe("($12.00)");
});
