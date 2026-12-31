import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getEdgeContrast } from "#app/test-utils/browser/contrast.ts";
import { getScaleValues, setSlider } from "#app/test-utils/browser/drawing.ts";

const surface = page.getByCss("[data-page]");
const samples = page.getByCss("[data-sample]");
const ratio = /^\d+\.\d:1$/;

test("keeps the edge of a field at 3:1 on every page", async () => {
  for (let lightness = 0; lightness <= 100; lightness += 5) {
    await setSlider("Lightness of the page", lightness);
    const [card, field] = getScaleValues("Contrast with the page");
    expect(card?.value).toBeLessThan(2);
    const contrast = getEdgeContrast(samples.nth(1), surface);
    expect(contrast).toBeGreaterThanOrEqual(3);
    expect(field?.value).toBe(Number(contrast.toFixed(1)));
  }
});

test("shows the measured values on a narrow screen", async () => {
  await page.viewport(320, 640);
  const figure = page.getByRole("figure");
  const rows = figure.getByRole("list").getByRole("listitem");
  await expect
    .poll(() => {
      const { left, right } = figure.element().getBoundingClientRect();
      return rows.elements().map((row) => {
        const value = row.firstElementChild?.lastElementChild;
        const visible = value?.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        });
        if (!value || !visible) return "hidden";
        const box = value.getBoundingClientRect();
        if (box.left < left || box.right > right) return "cut";
        return value.textContent;
      });
    })
    .toEqual([expect.stringMatching(ratio), expect.stringMatching(ratio)]);
});
