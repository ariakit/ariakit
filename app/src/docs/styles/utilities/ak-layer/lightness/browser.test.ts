import { expect, onTestFinished, test } from "vitest";
import { commands, page } from "vitest/browser";
import { getScaleValues, setSlider } from "#app/test-utils/browser/drawing.ts";

// The hatched part of the drawing. The values are rounded.
const GAP = { from: 55, to: 73 };

function getPage() {
  const label = page.getByText(/^page \d+$/).element().textContent;
  return Number(label?.replace("page ", ""));
}

test("raises, recesses, and separates a surface on every page", async () => {
  for (let lightness = 0; lightness <= 100; lightness += 5) {
    await setSlider("Lightness of the page", lightness);
    const [raised, recessed, different] = getScaleValues("Lightness");
    if (!raised || !recessed || !different) throw new Error("Missing surface");
    const surface = getPage();
    // The page is moved out of the gap too.
    for (const value of [surface, raised.value, recessed.value]) {
      expect(value > GAP.from && value < GAP.to).toBe(false);
    }
    // At its end, the scale has no room for another step.
    if (surface < 95 && surface !== GAP.from) {
      expect(raised.value).toBeGreaterThan(surface);
    }
    if (surface > 5 && surface !== GAP.to) {
      expect(recessed.value).toBeLessThan(surface);
    }
    expect(Math.abs(different.value - surface)).toBeGreaterThanOrEqual(5);
  }
});

test("moves a different surface to the side of the text", async () => {
  await setSlider("Lightness of the page", 95);
  expect(getScaleValues("Lightness")[2]?.value).toBeLessThan(getPage());
  await setSlider("Lightness of the page", 25);
  expect(getScaleValues("Lightness")[2]?.value).toBeGreaterThan(getPage());
});

test("keeps the surfaces apart when a person asks for more contrast", async () => {
  await commands.emulateMedia({ contrast: "more" });
  onTestFinished(() => commands.emulateMedia({ contrast: null }));
  await setSlider("Lightness of the page", 90);
  const [raised, recessed] = getScaleValues("Lightness");
  expect(raised?.value).toBeGreaterThan(getPage());
  expect(recessed?.value).toBeLessThan(getPage());
});

// Safari measured the content with the place that the thumb had on the wide
// page, so the drawing stayed too wide.
test("fits its content again after the page was wide", async () => {
  const getWidth = () => {
    return page.getByRole("figure").element().getBoundingClientRect().width;
  };
  await page.viewport(390, 844);
  await setSlider("Lightness of the page", 0);
  const width = getWidth();
  await setSlider("Lightness of the page", 100);
  await page.viewport(1280, 720);
  await expect.poll(getWidth).toBeGreaterThan(width + 50);
  await page.viewport(390, 844);
  await expect.poll(getWidth).toBeCloseTo(width, 0);
});
