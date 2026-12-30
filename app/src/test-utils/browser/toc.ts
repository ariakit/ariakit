import { expect } from "vitest";
import type { Locator } from "vitest/browser";

// The duration of the bar glide in the toc style recipe.
const GLIDE_DURATION = 200;

export async function expectTocBarStill(nav: Locator) {
  // The glide has no observable end state. Cross the transition duration before
  // checking that its pieces have stopped moving.
  await new Promise((resolve) => setTimeout(resolve, GLIDE_DURATION));
  await expect
    .poll(() => nav.element().getAnimations({ subtree: true }))
    .toHaveLength(0);
}
