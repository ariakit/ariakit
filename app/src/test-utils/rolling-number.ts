import type { Locator } from "@playwright/test";
import {
  getDigitWindows as readDigitWindows,
  formatDigits,
  pauseRolls as pauseElementRolls,
} from "./browser/rolling-number.ts";

export async function getShownDigits(number: Locator) {
  return formatDigits(await number.evaluate(readDigitWindows));
}

export function pauseRolls(number: Locator, fraction: number) {
  return number.evaluate(pauseElementRolls, fraction);
}
