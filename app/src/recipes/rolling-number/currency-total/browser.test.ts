import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/browser/rolling-number.ts";

/** Returns the Arabic-Indic digits of a text as the digits 0 to 9. */
function getDigits(text: string | null) {
  return Array.from(text ?? "")
    .map((char) => "٠١٢٣٤٥٦٧٨٩".indexOf(char))
    .filter((digit) => digit >= 0)
    .join("");
}

/** Waits until every roll and every part that shows or leaves stops. */
async function waitForMotion(number: Locator) {
  const element = number.element();
  const animations = element.getAnimations({ subtree: true });
  await Promise.allSettled(animations.map((animation) => animation.finished));
}

/** Returns the boxes of the digit windows, the visual layer, and the text. */
function getBoxes(number: Locator) {
  const element = number.element();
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
}

test("keeps the digits in order under the text layer in Arabic", async () => {
  const total = page.getByCss("dd .ui-rolling-number");
  await expect.element(total).toHaveTextContent("$79.99");
  await page.getByRole("radio", { name: "العربية" }).click();
  await expect.element(total).toMatchTextContent("١٬٢٤٩٫٥٠");
  await waitForMotion(total);
  expect(getShownDigits(total.element())).toBe(
    getDigits(total.element().textContent),
  );
  const before = getBoxes(total);
  // The digits run from the left in the order of the text.
  expect(before.windows).toEqual([...before.windows].sort((a, b) => a - b));
  expect(before.text).toEqual(before.visual);

  await page.getByRole("button", { name: "زيادة الكمية" }).click();
  await expect.element(total).toMatchTextContent("٢٬٤٩٩٫٠٠");
  pauseRolls(total.element(), 1);
  expect(getShownDigits(total.element())).toBe("249900");
  const after = getBoxes(total);
  expect(after.text).toEqual(after.visual);
});
