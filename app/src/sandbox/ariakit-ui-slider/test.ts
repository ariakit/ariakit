import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getCenterX, getThumb } from "./slider.test-helper.ts";

test("moves the thumb with a controlled value", async () => {
  const scope = page.getByRole("article", { name: "Value" });
  const slider = scope.getByRole("slider", { name: "Radius" });
  const thumb = getThumb(slider);
  await expect.element(scope.getByText("lg")).toBeVisible();
  const before = getCenterX(thumb);
  slider.element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(slider).toHaveValue("1");
  await expect.element(scope.getByText("md")).toBeVisible();
  // Each step is a third of the travel.
  const sliderBox = slider.element().getBoundingClientRect();
  const thumbBox = thumb.getBoundingClientRect();
  const step = (sliderBox.width - thumbBox.width) / 3;
  expect(getCenterX(thumb)).toBeCloseTo(before - step, 0);
});

// At the limit, a key press changes the input but not the value prop, so only
// the input that React puts back can return the thumb to 80.
test("keeps the thumb at a value that the parent limits", async () => {
  const scope = page.getByRole("article", { name: "Limited value" });
  const slider = scope.getByRole("slider", { name: "Limited volume" });
  const thumb = getThumb(slider);
  slider.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(scope.getByText("Volume 80")).toBeVisible();
  await expect.element(slider).toHaveValue("80");
  const atLimit = getCenterX(thumb);
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("80");
  // The thumb must not move, and no state changes when it stays, so cross the
  // frames that a wrong position would render in.
  await flushFrames();
  expect(getCenterX(thumb)).toBeCloseTo(atLimit, 0);
});

test("submits the value and moves the thumb back on a form reset", async () => {
  const scope = page.getByRole("article", { name: "Form" });
  const slider = scope.getByRole("slider", { name: "Brightness" });
  const thumb = getThumb(slider);
  const initial = getCenterX(thumb);
  slider.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("22");
  await scope.getByRole("button", { name: "Save" }).click();
  await expect.element(scope.getByText("Saved 22")).toBeVisible();
  expect(getCenterX(thumb)).toBeGreaterThan(initial);
  await scope.getByRole("button", { name: "Reset" }).click();
  await expect.element(slider).toHaveValue("20");
  await expect.poll(() => getCenterX(thumb)).toBeCloseTo(initial, 0);
});

test("moves the thumb back when a form that owns it after render resets", async () => {
  const scope = page.getByRole("article", { name: "Form attribute" });
  const slider = scope.getByRole("slider", { name: "Contrast" });
  const thumb = getThumb(slider);
  const initial = getCenterX(thumb);
  await scope.getByRole("button", { name: "Link the slider" }).click();
  await expect
    .element(scope.getByRole("button", { name: "Unlink the slider" }))
    .toBeVisible();
  slider.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("32");
  expect(getCenterX(thumb)).toBeGreaterThan(initial);
  await scope.getByRole("button", { name: "Reset" }).click();
  await expect.element(slider).toHaveValue("30");
  await expect.poll(() => getCenterX(thumb)).toBeCloseTo(initial, 0);
});

test("shows the native input in forced colors", async () => {
  const slider = page
    .getByRole("article", { name: "Default" })
    .getByRole("slider", { name: "Volume" });
  const track = getThumb(slider).parentElement;
  await expect.element(slider).toHaveStyle("opacity: 0");
  await commands.emulateMedia({ forcedColors: "active" });
  await expect.element(slider).toHaveStyle("opacity: 1");
  await expect.element(track).not.toBeVisible();
});
