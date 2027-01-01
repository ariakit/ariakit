import type { ComponentType } from "react";
import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { tabTo } from "#app/test-utils/browser/ariakit-ui.ts";
import { SliderLimit, SliderValueInputForm } from "./index.react.tsx";
import {
  getCenterX,
  getMarks,
  getThumb,
  getTrack,
} from "./slider.test-helper.ts";

/**
 * Shows the server markup of a component, which `hydrate` makes interactive.
 */
function renderServerMarkup(component: ComponentType) {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => consoleError.mockRestore());
  const container = document.createElement("div");
  container.innerHTML = renderToString(createElement(component));
  document.body.append(container);
  onTestFinished(() => container.remove());
  const hydrate = () => {
    const root = hydrateRoot(container, createElement(component));
    onTestFinished(() => root.unmount());
  };
  return { scope: page.elementLocator(container), hydrate };
}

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

// Neither the parent nor the field knows the value from before hydration.
const hydrated = [
  { title: "a controlled slider", component: SliderLimit, value: "60" },
  { title: "a slider field", component: SliderValueInputForm, value: "20" },
];

for (const { title, component, value } of hydrated) {
  test(`keeps the value of ${title} after a change before hydration`, async () => {
    const { scope, hydrate } = renderServerMarkup(component);
    const slider = scope.getByRole("slider");
    const initial = getCenterX(getThumb(slider));
    slider.element().focus();
    await userEvent.keyboard("{End}");
    await expect.element(slider).toHaveValue("100");

    hydrate();
    await expect.element(slider).toHaveValue(value);
    await expect
      .poll(() => getCenterX(getThumb(slider)))
      .toBeCloseTo(initial, 0);
  });
}

test("shows the value of the field after typing before hydration", async () => {
  const { scope, hydrate } = renderServerMarkup(SliderValueInputForm);
  const input = scope.getByRole("spinbutton");
  const slider = scope.getByRole("slider");
  await input.fill("55");
  hydrate();
  await expect.element(input).toHaveValue(20);
  await input.fill("55");
  await expect.element(slider).toHaveValue("55");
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

// An input that a person changed keeps its value, until a form reset.
test("follows a new default value after a form reset", async () => {
  const scope = page.getByRole("article", { name: "Form", exact: true });
  const slider = scope.getByRole("slider", { name: "Brightness" });
  const thumb = getThumb(slider);
  slider.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(slider).toHaveValue("0");
  await scope.getByRole("button", { name: "Reset" }).click();
  await expect.element(slider).toHaveValue("20");
  // The slider reads a reset in a timeout after the event, which nothing on the
  // page shows.
  await new Promise((resolve) => setTimeout(resolve, 50));
  const initial = getCenterX(thumb);
  await scope.getByRole("button", { name: "Load" }).click();
  await expect.element(slider).toHaveValue("60");
  await expect.poll(() => getCenterX(thumb)).toBeGreaterThan(initial);
});

// React ignores a change to the value that it saw last, which is the one from
// before the reset.
test("moves the thumb again to the value from before a form reset", async () => {
  for (const { box, name } of [
    { box: "Form", name: "Brightness" },
    { box: "Value input in a form", name: "Grain" },
  ]) {
    const slider = page
      .getByRole("article", { name: box, exact: true })
      .getByRole("slider", { name });
    const thumb = getThumb(slider);
    const initial = getCenterX(thumb);
    slider.element().focus();
    await userEvent.keyboard("{End}");
    await expect.poll(() => getCenterX(thumb)).toBeGreaterThan(initial);
    const atEnd = getCenterX(thumb);
    slider.query()?.closest("form")?.reset();
    await expect.poll(() => getCenterX(thumb)).toBeCloseTo(initial, 0);
    await userEvent.keyboard("{End}");
    await expect.element(slider).toHaveValue("100");
    await expect.poll(() => getCenterX(thumb)).toBeCloseTo(atEnd, 0);
  }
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

test("moves the thumb to the value that the app sets in onInput", async () => {
  const slider = page
    .getByRole("article", { name: "Snap" })
    .getByRole("slider", { name: "Pan" });
  await slider.fill("43");
  await expect.element(slider).toHaveValue("50");
  await expect
    .poll(() => getCenterX(getThumb(slider)))
    .toBeCloseTo(getCenterX(slider.element()), 0);
});

test("stops at the other thumb after the app sets a value in onInput", async () => {
  const scope = page.getByRole("article", { name: "Snap" });
  const start = scope.getByRole("slider", { name: "Snap start" });
  const end = scope.getByRole("slider", { name: "Snap end" });
  await start.fill("41");
  await expect.element(start).toHaveValue("45");
  await expect
    .poll(() => getCenterX(getThumb(start)))
    .toBeCloseTo(getCenterX(getThumb(end)), 0);
});

test("shows the native input in forced colors", async () => {
  const slider = page
    .getByRole("article", { name: "Default" })
    .getByRole("slider", { name: "Volume" });
  const track = getTrack(slider);
  await expect.element(slider).toHaveStyle("opacity: 0");
  await commands.emulateMedia({ forcedColors: "active" });
  await expect.element(slider).toHaveStyle("opacity: 1");
  await expect.element(track).not.toBeVisible();
});

test("names a slider with the label of its field and reads the format", async () => {
  const scope = page.getByRole("article", { name: "Field", exact: true });
  const slider = scope.getByRole("slider", { name: "Opacity" });
  await expect.element(slider).toHaveAttribute("aria-valuetext", "60%");
  await expect
    .element(slider)
    .toHaveAccessibleDescription("Text stays readable from 40%.");
  await scope.getByText("Opacity").click();
  await expect.element(slider).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "61%");
  await expect.element(scope.getByText("61%")).toBeVisible();
});

test("submits both values of a range and resets them", async () => {
  const scope = page.getByRole("article", { name: "Range", exact: true });
  const group = scope.getByRole("group", { name: "Price" });
  await expect
    .element(group)
    .toHaveAccessibleDescription("Per night, with taxes.");
  const start = group.getByRole("slider", { name: "Minimum" });
  const end = group.getByRole("slider", { name: "Maximum" });
  const initial = [start, end].map((slider) => getCenterX(getThumb(slider)));
  await expect.element(scope.getByText("$120 – $480")).toBeVisible();
  start.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(start).toHaveAttribute("aria-valuetext", "$130");
  end.element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(scope.getByText("$130 – $470")).toBeVisible();
  await scope.getByRole("button", { name: "Save" }).click();
  await expect.element(scope.getByText("Saved 130 to 470")).toBeVisible();
  await scope.getByRole("button", { name: "Reset" }).click();
  await expect.element(scope.getByText("$120 – $480")).toBeVisible();
  await expect.element(start).toHaveValue("120");
  await expect.element(end).toHaveValue("480");
  expect(getCenterX(getThumb(start))).toBeCloseTo(initial[0] ?? 0, 0);
  expect(getCenterX(getThumb(end))).toBeCloseTo(initial[1] ?? 0, 0);
});

test("writes one value when both values of a range are the same", async () => {
  const scope = page.getByRole("article", { name: "Range", exact: true });
  scope.getByRole("slider", { name: "Minimum" }).element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(scope.getByText("$480", { exact: true })).toBeVisible();
});

test("stops a thumb of a range at the other one", async () => {
  const scope = page.getByRole("article", { name: "Range stop" });
  const start = scope.getByRole("slider", { name: "Opens" });
  const end = scope.getByRole("slider", { name: "Closes" });
  start.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(scope.getByText("Open from 17 to 17")).toBeVisible();
  await expect.element(scope.getByText("Last input 17")).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(start).toHaveValue("17");
  await expect.element(end).toHaveValue("17");
  end.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(scope.getByText("Last input 24")).toBeVisible();
  await userEvent.keyboard("{Home}");
  await expect.element(end).toHaveValue("17");
  await expect.element(scope.getByText("Last input 17")).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(scope.getByText("Open from 17 to 18")).toBeVisible();
});

test("changes each value of a range with its own input", async () => {
  const scope = page.getByRole("article", { name: "Value inputs of a range" });
  const start = scope.getByRole("spinbutton", { name: "Minimum" });
  const end = scope.getByRole("spinbutton", { name: "Maximum" });
  await start.fill("90");
  await userEvent.tab();
  await expect.element(start).toHaveValue(70);
  await end.fill("85");
  await expect
    .element(scope.getByRole("slider", { name: "Maximum" }))
    .toHaveValue("85");
  await expect
    .element(scope.getByRole("slider", { name: "Minimum" }))
    .toHaveValue("70");
});

test("stops the wheel in a value input at the other value", async () => {
  const scope = page.getByRole("article", { name: "Value inputs of a range" });
  const start = scope.getByRole("spinbutton", { name: "Minimum" });
  await start.fill("69");
  await start.hover();
  await commands.wheel(0, -100);
  await expect.element(start).toHaveValue(70);
  await commands.wheel(0, -100);
  // Down again, because a value above 70 could show only after the assertion.
  await commands.wheel(0, 100);
  await expect.element(start).toHaveValue(69);
});

test("follows a value that the parent changes", async () => {
  const scope = page.getByRole("article", { name: "Value buttons" });
  const slider = scope.getByRole("slider", { name: "Copies" });
  const thumb = getThumb(slider);
  const before = getCenterX(thumb);
  await scope.getByRole("button", { name: "More copies" }).click();
  await expect.element(slider).toHaveValue("5");
  await expect
    .element(scope.getByRole("spinbutton", { name: "Number of copies" }))
    .toHaveValue(5);
  expect(getCenterX(thumb)).toBeGreaterThan(before);
});

test("puts text from the track above the native input in forced colors", async () => {
  const scope = page.getByRole("article", { name: "Text inside" });
  const slider = scope.getByRole("slider", { name: "Saturation" });
  const label = scope.getByText("Saturation");
  const isOver = () => {
    const labelBox = label.element().getBoundingClientRect();
    const sliderBox = slider.element().getBoundingClientRect();
    return labelBox.bottom > sliderBox.top;
  };
  expect(isOver()).toBe(true);
  await commands.emulateMedia({ forcedColors: "active" });
  await expect.poll(isOver).toBe(false);
});

test("draws the thumbs of a range in forced colors", async () => {
  const scope = page.getByRole("article", { name: "Range", exact: true });
  const start = scope.getByRole("slider", { name: "Minimum" });
  const end = scope.getByRole("slider", { name: "Maximum" });
  await commands.emulateMedia({ forcedColors: "active" });
  await expect.element(getThumb(start)).toBeVisible();
  await expect.element(getThumb(end)).toBeVisible();
  await expect.element(getTrack(start)).toBeVisible();
  // Each native input would fill the track from its minimum.
  await expect.element(start).toHaveStyle("opacity: 0");
  await expect.element(end).toHaveStyle("opacity: 0");
});

test("keeps the value of a field when the app cancels the form reset", async () => {
  const scope = page.getByRole("article", { name: "Canceled reset" });
  const slider = scope.getByRole("slider", { name: "Sharpness" });
  const reset = scope.getByRole("button", { name: "Reset" });
  slider.element().focus();
  await userEvent.keyboard("{End}");
  await reset.click();
  await expect
    .element(scope.getByText("Press again to lose your change"))
    .toBeVisible();
  // The slider reads a reset in a timeout after the event, which nothing on the
  // page shows.
  await new Promise((resolve) => setTimeout(resolve, 50));
  await expect.element(slider).toHaveValue("100");
  await reset.click();
  await expect.element(slider).toHaveValue("20");
});

test("keeps a typed number when the app cancels the form reset", async () => {
  const scope = page.getByRole("article", { name: "Canceled reset" });
  const slider = scope.getByRole("slider", { name: "Sharpness" });
  const input = scope.getByRole("spinbutton", { name: "Sharpness" });
  // The slider can't have this number, so it stays at 20.
  await input.fill("999");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(scope.getByText("Press again to lose your change"))
    .toBeVisible();
  // The input reads a reset in a timeout after the event, which nothing on the
  // page shows.
  await new Promise((resolve) => setTimeout(resolve, 50));
  await expect.element(input).toHaveValue(999);
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue(20);
  await userEvent.tab();
  await expect.element(slider).toHaveFocus();
  await expect.element(slider).toHaveValue("20");
});

test("gives the setter an array with the values that the slider can have", async () => {
  const scope = page.getByRole("article", { name: "Array with one value" });
  const slider = scope.getByRole("slider", { name: "Quantity" });
  await expect.element(slider).toHaveValue("8");
  slider.element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(scope.getByText("Last change 4")).toBeVisible();
  await scope.getByRole("button", { name: "Reset" }).click();
  await expect.element(scope.getByText("Last change 8")).toBeVisible();
  await expect.element(slider).toHaveValue("8");
});

test("keeps the thumb at the value that the parent of a field allows", async () => {
  const scope = page.getByRole("article", { name: "Limited field" });
  const slider = scope.getByRole("slider", { name: "Speed" });
  const thumb = getThumb(slider);
  slider.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(slider).toHaveValue("80");
  await expect.element(scope.getByText("80")).toBeVisible();
  const atLimit = getCenterX(thumb);
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("80");
  // No state changes when the thumb stays, so cross the frames that a wrong
  // position would render in.
  await flushFrames();
  expect(getCenterX(thumb)).toBeCloseTo(atLimit, 0);
});

test("starts a field without a value in the middle of its limits", async () => {
  const scope = page.getByRole("article", { name: "Field without a value" });
  const slider = scope.getByRole("slider", { name: "Tempo" });
  await expect.element(slider).toHaveValue("120");
  slider.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(slider).toHaveValue("200");
  await expect.element(scope.getByText("200 beats per minute")).toBeVisible();
});

test("shows a value that the parent changes after a person typed", async () => {
  const scope = page.getByRole("article", { name: "Value buttons" });
  const slider = scope.getByRole("slider", { name: "Copies" });
  const input = scope.getByRole("spinbutton", { name: "Number of copies" });
  await input.fill("5");
  await expect.element(slider).toHaveValue("5");
  await userEvent.keyboard("{PageUp}");
  await expect.element(slider).toHaveValue("8");
  await expect.element(input).toHaveValue(8);
  // The typed number would come back when the input loses the focus.
  await userEvent.tab();
  await expect.element(input).not.toHaveFocus();
  await expect.element(input).toHaveValue(8);
  await expect.element(slider).toHaveValue("8");
});

test("takes back a typed number when the form resets", async () => {
  const scope = page.getByRole("article", { name: "Value input in a form" });
  const slider = scope.getByRole("slider", { name: "Grain" });
  const input = scope.getByRole("spinbutton", { name: "Grain" });
  await input.fill("80");
  await expect.element(slider).toHaveValue("80");
  await userEvent.keyboard("{Escape}");
  await expect.element(slider).toHaveValue("20");
  await expect.element(input).toHaveValue(20);
  // The slider can't have this number, so it stays at 20 the whole time.
  await input.fill("5");
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue(20);
  // An old number would come back when the input loses the focus.
  await userEvent.tab();
  await expect.element(slider).toHaveFocus();
  await expect.element(slider).toHaveValue("20");
});

test("keeps the value of the field in its input when the form resets again", async () => {
  const scope = page.getByRole("article", { name: "Value input in a form" });
  const slider = scope.getByRole("slider", { name: "Grain" });
  const input = scope.getByRole("spinbutton", { name: "Grain" });
  await slider.fill("50");
  await expect.element(input).toHaveValue(50);
  await input.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue(20);
  await userEvent.keyboard("{Escape}");
  // The second reset changes no state, and the input shows the wrong number
  // only after it. The field resets in a timeout of 0ms, so wait longer.
  await new Promise((resolve) => setTimeout(resolve, 50));
  await expect.element(input).toHaveValue(20);
  await expect.element(slider).toHaveValue("20");
});

test("changes a field between one value and a range", async () => {
  const scope = page.getByRole("article", { name: "One value or a range" });
  const slider = scope.getByRole("slider", { name: "Price" });
  await expect.element(slider).toHaveValue("60");
  await scope.getByRole("button", { name: "Add a lowest price" }).click();
  const start = scope.getByRole("slider", { name: "Minimum" });
  const end = scope.getByRole("slider", { name: "Maximum" });
  await expect.element(start).toHaveValue("20");
  await expect.element(end).toHaveValue("60");
  end.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(end).toHaveValue("61");
  await scope.getByRole("button", { name: "Remove the lowest price" }).click();
  await expect.element(slider).toHaveValue("61");
});

// A color shift can go toward the surface and lower the contrast of the pin.
test("keeps the color of a filled pin on hover", async () => {
  const scope = page.getByRole("article", { name: "Thumbs" });
  const slider = scope.getByRole("slider", { name: "Filled pin", exact: true });
  const getColor = (element: Element) =>
    getComputedStyle(element).backgroundColor;
  const track = getTrack(slider);
  const fill = track.firstElementChild;
  if (!fill) throw new Error("The track has no fill");
  const thumb = getThumb(slider);
  const trackColor = getColor(track);
  const fillColor = getColor(fill);
  expect(getColor(thumb)).toBe(fillColor);
  await slider.hover();
  // The track shows that the hover styles apply.
  await expect.poll(() => getColor(track)).not.toBe(trackColor);
  expect(getColor(fill)).toBe(fillColor);
  expect(getColor(thumb)).toBe(fillColor);
});

test("lets the thumbs of a range with steps meet", async () => {
  const scope = page.getByRole("article", { name: "Range steps" });
  const start = scope.getByRole("slider", { name: "Shortest" });
  const end = scope.getByRole("slider", { name: "Longest" });
  end.element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(end).toHaveValue("40");
  start.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(start).toHaveValue("40");
  await expect.element(end).toHaveValue("40");
});

test("shows the focused thumb of a range with text inside in forced colors", async () => {
  const scope = page.getByRole("article", { name: "Text inside" });
  const group = scope.getByRole("group", { name: "Between" });
  const start = group.getByRole("slider", { name: "Minimum" });
  const end = group.getByRole("slider", { name: "Maximum" });
  await commands.emulateMedia({ forcedColors: "active" });
  await tabTo(start);
  await expect.element(getThumb(start)).toHaveStyle("outline-style: solid");
  await expect.element(getThumb(end)).toHaveStyle("outline-style: none");
});

// The browser maps the pointer to a value with the width of the native thumb.
// The one of the system is wider than a pin.
test("puts the thumb of a range under the pointer in forced colors", async () => {
  const start = page.getByRole("slider", { name: "Split pin start" });
  await commands.emulateMedia({ forcedColors: "active" });
  const thumb = getThumb(start);
  await expect.element(thumb).toBeVisible();
  const box = start.element().getBoundingClientRect();
  const { width } = thumb.getBoundingClientRect();
  const x = width / 2 + 0.05 * (box.width - width);
  await start.click({ position: { x, y: box.height / 2 } });
  await expect.element(start).toHaveValue("5");
  expect(getCenterX(thumb)).toBeCloseTo(box.x + x, 0);
});

test("keeps the native input of a range hidden when it has a class name", async () => {
  const scope = page.getByRole("article", { name: "Range steps" });
  const start = scope.getByRole("slider", { name: "Shortest" });
  await expect.element(start).toHaveStyle("cursor: ew-resize");
  await expect.element(start).toHaveStyle("opacity: 0");
});

test("names the value input with its own label", async () => {
  const scope = page.getByRole("article", { name: "Value buttons" });
  await expect
    .element(scope.getByRole("spinbutton"))
    .toHaveAccessibleName("Number of copies");
});

test("keeps the description of a field next to another one", async () => {
  await expect
    .element(page.getByRole("slider", { name: "Speed" }))
    .toHaveAccessibleDescription(
      "In kilometers per hour. The city sets the limit.",
    );
  await expect
    .element(page.getByRole("group", { name: "Length" }))
    .toHaveAccessibleDescription("In seconds. A long clip loads slowly.");
});

test("resets a field when a second reset in the same task is canceled", async () => {
  const scope = page.getByRole("article", { name: "Range", exact: true });
  const start = scope.getByRole("slider", { name: "Minimum" });
  start.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(scope.getByText("$0 – $480")).toBeVisible();
  const form = start.element().closest("form");
  form?.reset();
  form?.addEventListener("reset", (event) => event.preventDefault(), {
    once: true,
  });
  form?.reset();
  await expect.element(scope.getByText("$120 – $480")).toBeVisible();
  await expect.element(start).toHaveValue("120");
});

test("marks each step by default when there are 20 or fewer", async () => {
  const scope = page.getByRole("article", { name: "Default marks" });
  const fewSteps = scope.getByRole("slider", { name: "Few steps" });
  await expect.element(fewSteps).toBeVisible();
  expect(getMarks(fewSteps)).toHaveLength(21);
  for (const name of ["Many steps", "No steps", "Marks turned off"]) {
    const slider = scope.getByRole("slider", { name });
    await expect.element(slider).toBeVisible();
    expect(getMarks(slider)).toHaveLength(0);
  }
});

test("lines up the tracks of two fields when only one has marks", async () => {
  const scope = page.getByRole("article", { name: "Default marks" });
  const blur = scope.getByRole("slider", { name: "Blur" });
  await expect.element(blur).toBeVisible();
  expect(getMarks(blur)).toHaveLength(11);
  const opacity = scope.getByRole("slider", { name: "Opacity" });
  expect(getMarks(opacity)).toHaveLength(0);
  const { top } = getTrack(blur).getBoundingClientRect();
  expect(getTrack(opacity).getBoundingClientRect().top).toBeCloseTo(top, 0);
});

test("keeps the marks at the track next to a taller control", async () => {
  const scope = page.getByRole("article", { name: "Default marks" });
  const getDistance = (name: string) => {
    const slider = scope.getByRole("slider", { name });
    const [mark] = getMarks(slider);
    if (!mark) throw new Error("Missing mark");
    const track = getTrack(slider).getBoundingClientRect();
    return mark.getBoundingClientRect().top - track.bottom;
  };
  await expect
    .element(scope.getByRole("slider", { name: "Columns" }))
    .toBeVisible();
  expect(getDistance("Columns")).toBeCloseTo(getDistance("Few steps"), 0);
});

test("marks the steps of a range under its thumbs", async () => {
  const scope = page.getByRole("article", { name: "Range steps" });
  const longest = scope.getByRole("slider", { name: "Longest" });
  await expect.element(longest).toHaveValue("50");
  const marks = getMarks(longest);
  expect(marks).toHaveLength(11);
  const mark = marks[5];
  if (!mark) throw new Error("Missing mark");
  await expect
    .poll(() => getCenterX(getThumb(longest)))
    .toBeCloseTo(getCenterX(mark), 0);
});

test("keeps the text and the marks next to a track with text inside", async () => {
  const scope = page.getByRole("article", { name: "Text inside" });
  const getBox = (element: Element) => element.getBoundingClientRect();
  const getMiddle = (element: Element) => {
    const { top, height } = getBox(element);
    return top + height / 2;
  };
  // The description makes the second field taller, which stretches the first.
  const description = scope.getByText("Adds noise to the image.");
  await expect.element(description).toBeVisible();
  for (const [name, value] of [
    ["Quality", "6"],
    ["Grain", "3"],
  ] as const) {
    const slider = scope.getByRole("slider", { name });
    await expect.element(slider).toHaveValue(value);
    const track = getTrack(slider);
    // The limits come from the field.
    const marks = getMarks(slider);
    expect(marks).toHaveLength(11);
    const [mark] = marks;
    if (!mark) throw new Error("Missing mark");
    expect(getBox(mark).top - getBox(track).bottom).toBeCloseTo(2, 0);
    // The box of the label also covers the gap below it, so measure the value.
    const text = scope.getByText(value, { exact: true }).element();
    expect(getMiddle(text)).toBeCloseTo(getMiddle(track), 0);
  }
  const [mark] = getMarks(scope.getByRole("slider", { name: "Grain" }));
  if (!mark) throw new Error("Missing mark");
  const gap = getBox(description.element()).top - getBox(mark).bottom;
  expect(gap).toBeCloseTo(6, 0);
});
