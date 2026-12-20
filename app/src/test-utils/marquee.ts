import type { Locator } from "@playwright/test";
import { measureHiddenText } from "./browser/marquee.ts";

/** How much of the text its line hides now. */
export function getHiddenText(text: Locator) {
  return text.evaluate(measureHiddenText);
}
