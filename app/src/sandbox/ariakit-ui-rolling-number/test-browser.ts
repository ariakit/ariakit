import type { Locator } from "@playwright/test";
import {
  captureInView,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { getPartOffsets } from "#app/test-utils/rolling-number.ts";

const terms = ["שינוי", "יתרה", "מחיר בדולרים", "Total in pounds"];

withCaptures(import.meta.dirname, async ({ test }) => {
  /** Expects each part of a number to lie under its characters in the text. */
  const expectPartsOverText = async (number: Locator) => {
    const parts = await getPartOffsets(number);
    test.expect(parts.length).toBeGreaterThan(0);
    for (const { text, offset, offsetY } of parts) {
      test.expect(Math.abs(offset), text).toBeLessThan(1.5);
      test.expect(Math.abs(offsetY), text).toBeLessThan(1.5);
    }
    return parts;
  };

  for (const [index, term] of terms.entries()) {
    test(`shows each part over its text: ${term}`, async ({ q }) => {
      // Each term comes right before its definition.
      await test.expect(q.term().nth(index)).toHaveText(term);
      const number = q.definition().nth(index).locator(".ui-rolling-number");
      await expectPartsOverText(number);
    });
  }

  test("shows each part over its text in an indented paragraph", async ({
    q,
  }) => {
    const number = q
      .article("Number in an indented paragraph")
      .locator(".ui-rolling-number");
    const parts = await expectPartsOverText(number);
    test
      .expect(parts.map(({ text }) => text))
      .toEqual(["1", ",", "2", "9", "9"]);
  });

  test("shows each part over its text in a number with its own box", async ({
    q,
  }) => {
    const numbers = q
      .article("Numbers with their own box")
      .locator(".ui-rolling-number");
    await test.expect(numbers).toHaveCount(4);
    for (const number of await numbers.all()) {
      await expectPartsOverText(number);
    }
  });

  test("shows the brackets of a negative amount with hanging punctuation", async ({
    q,
  }) => {
    const number = q
      .article("Numbers in styled text")
      .locator(".ui-rolling-number")
      .last();
    const parts = await expectPartsOverText(number);
    test.expect(parts.map(({ text }) => text).join("")).toBe("($12.00)");
  });

  test("keeps inherited text styles on the digits @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorScheme(page, (colorScheme) =>
      captureInView({
        visual,
        box: q.article("Numbers in styled text"),
        colorScheme,
        item: "ariakit-ui-rolling-number/styled-text",
      }),
    );
  });
});
