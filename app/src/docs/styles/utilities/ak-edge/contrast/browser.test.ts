import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getScaleValues, setSlider } from "#app/test-utils/browser/drawing.ts";

test("keeps the edge of a field at 3:1 on every page", async () => {
  for (let lightness = 0; lightness <= 100; lightness += 5) {
    await setSlider("Lightness of the page", lightness);
    const [card, field] = getScaleValues("Contrast with the page");
    expect(card?.value).toBeLessThan(2);
    expect(field?.value).toBeGreaterThanOrEqual(3);
  }
});

test("shows the measured values on a narrow screen", async () => {
  await page.viewport(320, 640);
  const figure = page.getByRole("figure");
  const rows = figure.getByRole("list").getByRole("listitem");
  await expect
    .poll(() => {
      const edge = figure.element().getBoundingClientRect().right;
      return rows.elements().map((row) => {
        const value = row.firstElementChild?.lastElementChild;
        return value && value.getBoundingClientRect().right < edge;
      });
    })
    .toEqual([true, true]);
});
