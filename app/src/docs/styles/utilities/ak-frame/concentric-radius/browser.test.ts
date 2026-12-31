import { expect, onTestFinished, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { getLightness, paint } from "#app/components/drawing/color.ts";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  expectCorner,
  getDrawingValues,
} from "#app/test-utils/browser/drawing.ts";

const outer = page.getByCss("[data-outer]");
const inner = page.getByCss("[data-inner]");

async function setPadding(value: number) {
  const slider = page.getByRole("slider", {
    name: "Padding of the outer frame",
  });
  // The first value is 2px, and each press adds 2px.
  slider.element().focus();
  await userEvent.keyboard(`{Home}${"{ArrowRight}".repeat(value / 2 - 1)}`);
  await expect.element(slider).toHaveAttribute("aria-valuetext", `${value}px`);
}

// The outer radius is 16px. The inner frame asks for the same radius, or for
// none.
for (const { padding, own, none } of [
  { padding: 2, own: 14, none: 14 },
  { padding: 8, own: 8, none: 8 },
  { padding: 12, own: 8, none: 4 },
  { padding: 16, own: 8, none: 0 },
  { padding: 28, own: 13.3, none: 0 },
  { padding: 40, own: 16, none: 0 },
]) {
  test(`draws both corners at a padding of ${padding}px`, async () => {
    await setPadding(padding);
    for (const { name, radius } of [
      { name: "Own radius", radius: own },
      { name: "No radius", radius: none },
    ]) {
      await page.getByRole("radio", { name }).click();
      await expect
        .poll(getDrawingValues)
        .toEqual(["16px", `${radius}px`, `${padding}px`]);
      const { width } = outer.element().getBoundingClientRect();
      const scale =
        width / Number.parseFloat(getComputedStyle(outer.element()).width);
      await expectCorner({
        element: () => outer.element(),
        radius: 16,
        scale,
        mark: "brand",
      });
      await expectCorner({
        element: () => inner.element(),
        radius,
        scale,
        mark: "secondary",
      });
    }
  });
}

test("explains the corner and shows its code at each distance", async () => {
  const figure = page.getByRole("figure");
  const code = page.getByRole("list", { name: "Code" });
  for (const { padding, name, text } of [
    { padding: 4, name: "Own radius", text: "16 − 4 = 12px" },
    { padding: 20, name: "Own radius", text: "on its way back" },
    { padding: 36, name: "Own radius", text: "on its own" },
    { padding: 12, name: "No radius", text: "16 − 12 = 4px" },
    { padding: 16, name: "No radius", text: "it’s square" },
  ]) {
    await setPadding(padding);
    await page.getByRole("radio", { name }).click();
    await expect.poll(() => figure.element().textContent).toContain(text);
    await expect
      .poll(() => code.element().textContent)
      .toContain(`ak-frame-2xl/${padding / 4}"`);
  }
});

test("puts the marks of the slider below its thumb", async () => {
  const thumb = page.getByCss(".ui-slider-thumb");
  const getCenter = (element?: Element | null) => {
    const box = element?.getBoundingClientRect();
    return box ? box.x + box.width / 2 : 0;
  };
  for (const padding of [8, 32]) {
    await setPadding(padding);
    const label = page.getByText(String(padding), { exact: true });
    // The line of the mark, above its label.
    const getLine = () => label.element().firstElementChild;
    await expect
      .poll(() => getCenter(getLine()) - getCenter(thumb.element()))
      .toBeCloseTo(0, 0);
  }
});

test("keeps the frames apart when a person asks for more contrast", async () => {
  await commands.emulateMedia({ contrast: "more" });
  onTestFinished(() => commands.emulateMedia({ contrast: null }));
  const [outerLightness = 0, innerLightness = 0] = [outer, inner].map((frame) =>
    getLightness(paint(getComputedStyle(frame.element()).backgroundColor)),
  );
  expect(Math.abs(outerLightness - innerLightness)).toBeGreaterThan(5);
});

test("keeps the radii that its text names with a rounder theme", async () => {
  const root = document.documentElement;
  root.style.setProperty("--radius", "0.5em");
  onTestFinished(() => void root.style.removeProperty("--radius"));
  // The drawing measures on the next frame, and renders after it.
  await flushFrames(3);
  await expect.element(outer).toHaveStyle({ borderTopLeftRadius: "16px" });
  await expect.element(inner).toHaveStyle({ borderTopLeftRadius: "8px" });
  await expect.poll(getDrawingValues).toEqual(["16px", "8px", "8px"]);
});
