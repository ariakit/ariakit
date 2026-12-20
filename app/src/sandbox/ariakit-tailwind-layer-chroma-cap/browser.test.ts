import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

/**
 * Returns the OKLCH chroma of the background color of the element.
 */
function getBackgroundChroma(locator: Locator) {
  const element = locator.element();
  // A relative color converts the computed background to OKLCH, whatever color
  // space the engine serializes it in.
  const probe = document.createElement("i");
  const background = getComputedStyle(element).backgroundColor;
  probe.style.color = `oklch(from ${background} l c h)`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  const chroma = color.match(/^oklch\(\S+ (\S+)/)?.[1];
  if (chroma == null) {
    throw new Error(`Unexpected color: ${color}`);
  }
  return Number(chroma);
}

// ak-layer-max-c-auto peaks above the P3 maximum at mid lightness, so it must
// not let a vivid source keep more chroma than a layer without bounds.
test("caps auto chroma at the P3 maximum at mid lightness", async () => {
  await expect
    .poll(() => getBackgroundChroma(page.getByText("Vivid red card")))
    .toBeCloseTo(0.368, 3);
  await expect
    .poll(() => getBackgroundChroma(page.getByText("Saturated brand card")))
    .toBeCloseTo(0.368, 3);
});

test("caps auto chroma at the P3 maximum of the theme", async () => {
  const card = page.getByText(
    "Vivid red card in a theme with a lower P3 maximum",
  );
  await expect.poll(() => getBackgroundChroma(card)).toBeCloseTo(0.3, 3);
});

// Near white, the curve is still the cap: 1.607 * 0.95 * (1 - 0.95).
test("keeps the auto chroma curve near white", async () => {
  const card = page.getByText("Pale red card");
  await expect.poll(() => getBackgroundChroma(card)).toBeCloseTo(0.0763, 3);
});

// A bare layer below an auto-capped layer computes its color, so its own
// --chroma-p3-max applies instead of the chroma of the card (0.05).
// https://github.com/ariakit/ariakit/pull/8850#discussion_r4924288437
test("applies the P3 maximum of a bare child layer", async () => {
  const note = page.getByText("Note with a lower P3 maximum");
  await expect.poll(() => getBackgroundChroma(note)).toBeCloseTo(0.01, 3);
});

// The layer raises these cards out of the forbidden range, to lightness 0.7586
// and 0.7662, and the auto curve reads that lightness in every browser, with or
// without a state utility: 1.607 * 0.7586 * (1 - 0.7586) and 1.607 * 0.7662 *
// (1 - 0.7662).
// https://github.com/ariakit/ariakit/issues/8851
test("caps auto chroma at the raised lightness", async () => {
  const cards = [
    ["P3 red card", 0.2943],
    ["P3 red card with a state utility", 0.2943],
    ["Mid red card", 0.2879],
    ["Mid red card with a state utility", 0.2879],
  ] as const;
  for (const [name, chroma] of cards) {
    await expect
      .poll(() => getBackgroundChroma(page.getByText(name)))
      .toBeCloseTo(chroma, 3);
  }
});
