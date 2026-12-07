import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { getShownDigits, pauseRolls } from "#app/test-utils/rolling-number.ts";

/** Returns the Arabic-Indic digits of a text as the digits 0 to 9. */
function getDigits(text: string | null) {
  return Array.from(text ?? "")
    .map((char) => "٠١٢٣٤٥٦٧٨٩".indexOf(char))
    .filter((digit) => digit >= 0)
    .join("");
}

/** Waits until every roll and every part that shows or leaves stops. */
function waitForMotion(number: Locator) {
  return number.evaluate(async (element) => {
    const animations = element.getAnimations({ subtree: true });
    await Promise.allSettled(animations.map((animation) => animation.finished));
  });
}

/** Returns the boxes of the digit windows, the visual layer, and the text. */
function getBoxes(number: Locator) {
  return number.evaluate((element) => {
    const box = (selector: string) => {
      const rect = element.querySelector(selector)?.getBoundingClientRect();
      return {
        x: Math.round(rect?.x ?? 0),
        width: Math.round(rect?.width ?? 0),
      };
    };
    const windows = element.querySelectorAll(".ui-rolling-number-digit");
    return {
      windows: Array.from(windows, (digit) => digit.getBoundingClientRect().x),
      visual: box(".ui-rolling-number-visual"),
      text: box(".ui-rolling-number-text"),
    };
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps the digits in order under the text layer in Arabic", async ({
    page,
    q,
  }) => {
    const total = page.locator("dd .ui-rolling-number");
    await test.expect(total).toHaveText("$79.99");
    await q.radio("العربية").click();
    await test.expect(total).toContainText("١٬٢٤٩٫٥٠");
    await waitForMotion(total);
    test
      .expect(await getShownDigits(total))
      .toBe(getDigits(await total.textContent()));
    const before = await getBoxes(total);
    // The digits run from the left in the order of the text.
    test
      .expect(before.windows)
      .toEqual([...before.windows].sort((a, b) => a - b));
    test.expect(before.text).toEqual(before.visual);

    await q.button("زيادة الكمية").click();
    await test.expect(total).toContainText("٢٬٤٩٩٫٠٠");
    await pauseRolls(total, 1);
    test.expect(await getShownDigits(total)).toBe("249900");
    const after = await getBoxes(total);
    test.expect(after.text).toEqual(after.visual);
  });
});
