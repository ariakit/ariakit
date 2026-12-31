import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getScaleValues, setSlider } from "#app/test-utils/browser/drawing.ts";

for (const color of ["Brand", "Warning", "Danger"]) {
  test(`keeps ${color} readable on every page`, async () => {
    await page.getByRole("radio", { name: color }).click();
    const fixed: number[] = [];
    for (let lightness = 0; lightness <= 100; lightness += 5) {
      await setSlider("Lightness of the page", lightness);
      const [plain, adaptive] = getScaleValues("Contrast with the page");
      fixed.push(plain?.value ?? 0);
      expect(adaptive?.value).toBeGreaterThanOrEqual(4.5);
    }
    // The text next to it shows what the utility prevents.
    expect(Math.min(...fixed)).toBeLessThan(2);
  });
}
