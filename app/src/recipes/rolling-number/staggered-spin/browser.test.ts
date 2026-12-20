import { expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/browser/rolling-number.ts";

test("stops the reels one by one from the left", async () => {
  const number = page.getByCss(".ui-rolling-number");
  const digits = number.getByCss(".ui-rolling-number-digit");
  // Each reel rolls 150 ms longer than the reel on its left.
  const durations = digits
    .elements()
    .map((element) => getComputedStyle(element, "::before").transitionDuration);
  expect(durations).toEqual(["0.9s", "1.05s", "1.2s", "1.35s", "1.5s"]);
  // A draw can repeat the number, so the test spins again until it changes.
  await expect
    .poll(async () => {
      await page.getByRole("button", { name: "Spin" }).click();
      return number.element().textContent;
    })
    .not.toBe("77777");
  pauseRolls(number.element(), 1);
  const text = number.element().textContent;
  expect(getShownDigits(number.element())).toBe(text);
});
