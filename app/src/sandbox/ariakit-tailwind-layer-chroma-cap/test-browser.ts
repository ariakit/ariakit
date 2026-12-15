import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

/**
 * Returns the OKLCH chroma of the background color of the element.
 */
function getBackgroundChroma(locator: Locator) {
  return locator.evaluate((element) => {
    // A relative color converts the computed background to OKLCH, whatever
    // color space the engine serializes it in.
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
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  // ak-layer-max-c-auto peaks above the P3 maximum at mid lightness, so it must
  // not let a vivid source keep more chroma than a layer without bounds.
  test("caps auto chroma at the P3 maximum at mid lightness", async ({ q }) => {
    await expect
      .poll(() => getBackgroundChroma(q.text("Vivid red card")))
      .toBeCloseTo(0.368, 3);
    await expect
      .poll(() => getBackgroundChroma(q.text("Saturated brand card")))
      .toBeCloseTo(0.368, 3);
  });

  test("caps auto chroma at the P3 maximum of the theme", async ({ q }) => {
    const card = q.text("Vivid red card in a theme with a lower P3 maximum");
    await expect.poll(() => getBackgroundChroma(card)).toBeCloseTo(0.3, 3);
  });

  // Near white, the curve is still the cap: 1.607 * 0.95 * (1 - 0.95).
  test("keeps the auto chroma curve near white", async ({ q }) => {
    const card = q.text("Pale red card");
    await expect.poll(() => getBackgroundChroma(card)).toBeCloseTo(0.0763, 3);
  });
});
