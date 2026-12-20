import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  expectMeasure,
  getComputedLength,
  getRadiusCenter,
} from "#app/test-utils/browser/measure.ts";

// The figure shows the frames at 2×.
const ZOOM = 2;

function getFrames() {
  const inner = page.getByText("Inner frame").element();
  const outer = inner.parentElement;
  if (!outer) throw new Error("Missing outer frame");
  return { inner, outer };
}

async function setSlider(slider: Locator, value: number) {
  slider.element().focus();
  await userEvent.keyboard(`{Home}${"{ArrowRight}".repeat(value)}`);
  await expect.element(slider).toHaveProperty("valueAsNumber", value);
}

test("shows the radii and the padding of the frames at 1×", async () => {
  const { inner, outer } = getFrames();
  for (const [radius, padding] of [
    [2, 2],
    [0, 0],
    [3, 3],
    [1, 1],
  ] as const) {
    await setSlider(page.getByRole("slider", { name: "Outer radius" }), radius);
    await setSlider(
      page.getByRole("slider", { name: "Outer padding" }),
      padding,
    );
    const outerRadius = getComputedLength(outer, "border-top-left-radius");
    const innerRadius = getComputedLength(inner, "border-top-left-radius");
    const outerPadding = getComputedLength(outer, "padding-top");
    await expectMeasure("Outer radius", outerRadius);
    await expectMeasure("Inner radius", innerRadius);
    await expectMeasure("Outer padding", outerPadding);
  }
});

// The inner corner is square when the padding is at least the outer radius.
test("keeps the inner radius at the outer radius less the padding", async () => {
  const { inner, outer } = getFrames();
  const radiusSlider = page.getByRole("slider", { name: "Outer radius" });
  const paddingSlider = page.getByRole("slider", { name: "Outer padding" });
  const maxRadius = Number(radiusSlider.element().getAttribute("max"));
  const maxPadding = Number(paddingSlider.element().getAttribute("max"));
  for (let radius = 0; radius <= maxRadius; radius++) {
    await setSlider(radiusSlider, radius);
    for (let padding = 0; padding <= maxPadding; padding++) {
      await setSlider(paddingSlider, padding);
      const outerRadius = getComputedLength(outer, "border-top-left-radius");
      const outerPadding = getComputedLength(outer, "padding-top");
      await expect
        .poll(() => getComputedLength(inner, "border-top-left-radius"))
        .toBeCloseTo(Math.max(0, outerRadius - outerPadding), 1);
    }
  }
});

// Both circles share the center that the outer radius sets at the figure's
// zoom.
test("draws both radii around one center at the zoom", async () => {
  const { outer } = getFrames();
  await setSlider(page.getByRole("slider", { name: "Outer radius" }), 3);
  await setSlider(page.getByRole("slider", { name: "Outer padding" }), 3);
  const outerRadius = getComputedLength(outer, "border-top-left-radius");
  await expectMeasure("Outer radius", outerRadius);
  const offset = outerRadius * ZOOM;
  // The zoom resizes the stage after a padding change. Measure the dot and the
  // outer corner in the same frame while each radius catches up.
  for (const name of ["Outer radius", "Inner radius"]) {
    await expect
      .poll(() => {
        const center = getRadiusCenter(name);
        const box = outer.getBoundingClientRect();
        return { x: center.x - box.x, y: center.y - box.y };
      })
      .toEqual({
        x: expect.closeTo(offset, 0),
        y: expect.closeTo(offset, 0),
      });
  }
});
