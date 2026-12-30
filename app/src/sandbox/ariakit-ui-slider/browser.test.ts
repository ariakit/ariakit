import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectFocusVisible,
  tabTo,
} from "#app/test-utils/browser/ariakit-ui.ts";
import { getCenterX, getThumb } from "./slider.test-helper.ts";

// Each engine maps the pointer to a value over the width of the input less the
// width of its own thumb. When the drawn thumb has another size or position, a
// press on it moves the value. The custom parts have a thumb large enough that
// a native thumb of the default size moves the value by a whole step near the
// ends.
test("puts the drawn thumb under the pointer that sets the value", async () => {
  for (const { box, name, values } of [
    { box: "Default", name: "Volume", values: [10, 50, 90] },
    { box: "Right to left", name: "Balance", values: [90, 50, 10] },
    { box: "Custom parts", name: "Progress goal", values: [10, 50, 90] },
  ]) {
    const slider = page
      .getByRole("article", { name: box })
      .getByRole("slider", { name });
    const thumb = getThumb(slider);
    const sliderBox = slider.element().getBoundingClientRect();
    const thumbBox = thumb.getBoundingClientRect();
    const travel = sliderBox.width - thumbBox.width;
    for (const [index, ratio] of [0.1, 0.5, 0.9].entries()) {
      const x = thumbBox.width / 2 + ratio * travel;
      const y = sliderBox.height / 2;
      await slider.click({ position: { x, y } });
      await expect.element(slider).toHaveValue(`${values[index]}`);
      expect(getCenterX(thumb)).toBeCloseTo(sliderBox.x + x, 0);
    }
  }
});

test("shows the focus ring on the thumb when the input has keyboard focus", async () => {
  const slider = page
    .getByRole("article", { name: "Default" })
    .getByRole("slider", { name: "Volume" });
  const thumb = getThumb(slider);
  await expect.element(thumb).toHaveStyle("outline-style: none");
  await tabTo(slider);
  await expectFocusVisible(slider);
  await expect.element(thumb).toHaveStyle("outline-style: solid");
  await expect.element(thumb).toHaveStyle("outline-width: 2px");
});

// Safari focuses a range input on click only when it has a tab index.
test("moves the value with arrow keys after a click", async () => {
  const slider = page
    .getByRole("article", { name: "Default" })
    .getByRole("slider", { name: "Volume" });
  await slider.click();
  await expect.element(slider).toHaveFocus();
  await expect.element(slider).toHaveValue("50");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("51");
});

// The thumb reads the focus of its own input, not the focus of an element
// before the slider.
test("shows no focus ring on the thumb when a field before it has focus", async () => {
  const scope = page.getByRole("article", { name: "Number field" });
  const field = scope.getByRole("spinbutton", { name: "Opacity percent" });
  const thumb = getThumb(scope.getByRole("slider", { name: "Opacity" }));
  await tabTo(field);
  await expectFocusVisible(field);
  await expect.element(thumb).toHaveStyle("outline-style: none");
});
