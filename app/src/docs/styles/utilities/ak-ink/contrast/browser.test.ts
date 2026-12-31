import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getTextContrast } from "#app/test-utils/browser/contrast.ts";
import { getScaleValues, setSlider } from "#app/test-utils/browser/drawing.ts";

const surface = page.getByCss("[data-page]");
const samples = page.getByCss("[data-sample]");

test("stops before the text gets too faint on every page", async () => {
  for (const step of [0, 4]) {
    await setSlider("Strength of the text", step);
    for (let lightness = 0; lightness <= 100; lightness += 10) {
      await setSlider("Lightness of the page", lightness);
      const [opacity, ink] = getScaleValues("Contrast with the page");
      expect(opacity?.value).toBeLessThan(4.5);
      // The drawing rounds its values, so the limit needs the exact one.
      const contrast = getTextContrast(samples.nth(1), surface);
      expect(contrast).toBeGreaterThanOrEqual(4.5);
      expect(ink?.value).toBe(Number(contrast.toFixed(1)));
    }
  }
});

test("follows the number while the text is easy to read", async () => {
  await setSlider("Strength of the text", 8);
  const [opacity, ink] = getScaleValues("Contrast with the page");
  expect(ink?.name).toBe("ak-ink-80");
  expect(ink?.value).toBeCloseTo(opacity?.value ?? 0, 0);
  await expect.element(page.getByText("opacity 80%")).toBeVisible();
});
