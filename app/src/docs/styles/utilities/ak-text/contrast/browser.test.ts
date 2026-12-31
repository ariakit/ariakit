import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getTextContrast } from "#app/test-utils/browser/contrast.ts";
import { getScaleValues, setSlider } from "#app/test-utils/browser/drawing.ts";

const surface = page.getByCss("[data-page]");
const samples = page.getByCss("[data-sample]");

for (const color of ["Brand", "Warning", "Danger"]) {
  test(`keeps ${color} readable on every page`, async () => {
    await page.getByRole("radio", { name: color }).click();
    const fixed: number[] = [];
    for (let lightness = 0; lightness <= 100; lightness += 5) {
      await setSlider("Lightness of the page", lightness);
      const [plain, adaptive] = getScaleValues("Contrast with the page");
      fixed.push(plain?.value ?? 0);
      // The drawing rounds its values, so the limit needs the exact one.
      const contrast = getTextContrast(samples.nth(1), surface);
      expect(contrast).toBeGreaterThanOrEqual(4.5);
      expect(adaptive?.value).toBe(Number(contrast.toFixed(1)));
    }
    // The text next to it shows what the utility prevents.
    expect(Math.min(...fixed)).toBeLessThan(2);
  });
}

test("names the limit for people who can't see the line", () => {
  const limit = page.getByText("4.5 for text").element();
  expect(limit.closest("[aria-hidden]")).toBeNull();
});

test("measures while only its controls are on screen", async () => {
  await page.viewport(400, 240);
  const slider = page.getByRole("slider", { name: "Lightness of the page" });
  slider.element().scrollIntoView();
  await flushFrames(3);
  expect(surface.element().getBoundingClientRect().bottom).toBeLessThan(0);
  const [, before] = getScaleValues("Contrast with the page");
  await setSlider("Lightness of the page", 0);
  await expect
    .poll(() => getScaleValues("Contrast with the page")[1]?.value)
    .not.toBe(before?.value);
});
