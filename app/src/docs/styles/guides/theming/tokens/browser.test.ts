import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { setSlider } from "#app/test-utils/browser/drawing.ts";

/** Reads each contrast of the card with the least one that it needs. */
function getContrasts() {
  const values = page.getByCss("[aria-label='Contrast'] dd");
  return values.elements().map((value) => {
    const [ratio, limit] = (value.textContent ?? "").split(" of ");
    return {
      ratio: Number.parseFloat(ratio ?? ""),
      limit: Number.parseFloat(limit ?? ""),
    };
  });
}

test("keeps the card readable with other tokens", async () => {
  for (const hue of [30, 110, 250]) {
    await setSlider("Hue", hue);
    for (let canvas = 0; canvas <= 100; canvas += 10) {
      await setSlider("Lightness of the canvas", canvas);
      const contrasts = getContrasts();
      expect(contrasts).toHaveLength(3);
      for (const { ratio, limit } of contrasts) {
        expect(ratio).toBeGreaterThanOrEqual(limit);
      }
    }
  }
});

test("gives the corners of the card the radius of the token", async () => {
  const card = page.getByCss("[data-card]");
  for (const radius of [0, 8, 24]) {
    await setSlider("Radius of a card", radius);
    await expect
      .element(card)
      .toHaveStyle({ borderTopLeftRadius: `${radius}px` });
    await expect
      .element(page.getByText(`--radius-card: ${radius}px;`))
      .toBeVisible();
  }
});
