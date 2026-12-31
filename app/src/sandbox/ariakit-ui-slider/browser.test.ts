import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectFocusVisible,
  tabTo,
} from "#app/test-utils/browser/ariakit-ui.ts";
import { getCenterX, getThumb, getTrack } from "./slider.test-helper.ts";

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

// Browsers move by one step with an arrow key, also with Shift.
test("moves the value by a tenth of the range with Shift and an arrow key", async () => {
  const getSlider = (box: string, name: string) =>
    page.getByRole("article", { name: box }).getByRole("slider", { name });
  const press = (key: string) => userEvent.keyboard(`{Shift>}{${key}}{/Shift}`);

  const volume = getSlider("Default", "Volume");
  const thumb = getThumb(volume);
  const center = getCenterX(thumb);
  volume.element().focus();
  await press("ArrowRight");
  await expect.element(volume).toHaveValue("60");
  expect(getCenterX(thumb)).toBeGreaterThan(center);
  await press("ArrowUp");
  await expect.element(volume).toHaveValue("70");
  await press("ArrowLeft");
  await press("ArrowDown");
  await expect.element(volume).toHaveValue("50");

  const balance = getSlider("Right to left", "Balance");
  balance.element().focus();
  await press("ArrowRight");
  await expect.element(balance).toHaveValue("15");
  await press("ArrowUp");
  await expect.element(balance).toHaveValue("25");

  // A tenth of this range is less than one step.
  const radius = getSlider("Value", "Radius");
  radius.element().focus();
  await press("ArrowLeft");
  await expect.element(radius).toHaveValue("1");

  // The parent keeps this value at 80 or less.
  const limited = getSlider("Limited value", "Limited volume");
  limited.element().focus();
  await press("ArrowRight");
  await press("ArrowRight");
  await press("ArrowRight");
  await expect.element(page.getByText("Volume 80")).toBeVisible();
  await expect.element(limited).toHaveValue("80");

  // The end thumb is less than a large step away.
  const opens = getSlider("Range stop", "Opens");
  const closes = getSlider("Range stop", "Closes");
  await expect.element(closes).toHaveValue("17");
  opens.element().focus();
  await userEvent.keyboard("{End}{ArrowLeft}");
  await expect.element(opens).toHaveValue("16");
  await press("ArrowRight");
  await expect.element(opens).toHaveValue("17");
  await expect.element(closes).toHaveValue("17");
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

// Two inputs share the track, and each one takes the pointer on its side of the
// middle between the thumbs. Engines hit-test and draw the clipped inputs
// themselves.
test("moves the thumb of a range that is nearer to the pointer", async () => {
  for (const { box, names, isRTL } of [
    { box: "Range stop", names: ["Opens", "Closes"], isRTL: false },
    {
      box: "Range right to left",
      names: ["First day", "Last day"],
      isRTL: true,
    },
    {
      box: "Left to right in RTL",
      names: ["Clip start", "Clip end"],
      isRTL: false,
    },
  ]) {
    const scope = page.getByRole("article", { name: box });
    const [start, end] = names.map((name) =>
      scope.getByRole("slider", { name }),
    );
    if (!start) throw new Error("Missing start slider");
    if (!end) throw new Error("Missing end slider");
    const root = start.element().parentElement;
    if (!root) throw new Error("Missing slider");
    const { width, height } = start.element().getBoundingClientRect();
    const click = async (ratio: number) => {
      const x = width * (isRTL ? 1 - ratio : ratio);
      await page.elementLocator(root).click({ position: { x, y: height / 2 } });
      return start.element().getBoundingClientRect().x + x;
    };
    const endBefore = getCenterX(getThumb(end));
    const startX = await click(0.25);
    await expect
      .poll(() => Math.abs(getCenterX(getThumb(start)) - startX))
      .toBeLessThan(width / 24);
    expect(getCenterX(getThumb(end))).toBeCloseTo(endBefore, 0);
    const startBefore = getCenterX(getThumb(start));
    const endX = await click(0.9);
    await expect
      .poll(() => Math.abs(getCenterX(getThumb(end)) - endX))
      .toBeLessThan(width / 24);
    expect(getCenterX(getThumb(start))).toBeCloseTo(startBefore, 0);
  }
});

test("separates two thumbs with the same value in both directions", async () => {
  const scope = page.getByRole("article", { name: "Range stop" });
  const start = scope.getByRole("slider", { name: "Opens" });
  const end = scope.getByRole("slider", { name: "Closes" });
  const root = start.element().parentElement;
  if (!root) throw new Error("Missing slider");
  const { x, width, height } = start.element().getBoundingClientRect();
  for (const direction of [-1, 1]) {
    start.element().focus();
    await userEvent.keyboard("{End}");
    await expect.element(end).toHaveValue("17");
    await expect.element(start).toHaveValue("17");
    const position = getCenterX(getThumb(start)) - x + direction * (width / 8);
    await page
      .elementLocator(root)
      .click({ position: { x: position, y: height / 2 } });
    if (direction < 0) {
      await expect.element(start).toHaveValue("14");
      await expect.element(end).toHaveValue("17");
    } else {
      await expect.element(start).toHaveValue("17");
      await expect.element(end).toHaveValue("20");
    }
  }
});

test("shows the focus ring only on the thumb of the focused input", async () => {
  const scope = page.getByRole("article", { name: "Range stop" });
  const start = scope.getByRole("slider", { name: "Opens" });
  const end = scope.getByRole("slider", { name: "Closes" });
  await tabTo(start);
  await expect.element(getThumb(start)).toHaveStyle("outline-style: solid");
  await expect.element(getThumb(end)).toHaveStyle("outline-style: none");
  await tabTo(end);
  await expect.element(getThumb(start)).toHaveStyle("outline-style: none");
  await expect.element(getThumb(end)).toHaveStyle("outline-style: solid");
});

test("shows which thumb has focus when the text is inside the track", async () => {
  const scope = page.getByRole("article", { name: "Text inside" });
  const group = scope.getByRole("group", { name: "Between" });
  const start = group.getByRole("slider", { name: "Minimum" });
  const end = group.getByRole("slider", { name: "Maximum" });
  await tabTo(start);
  await expectFocusVisible(start);
  await expect.element(getThumb(start)).toHaveStyle("opacity: 1");
  await expect.element(getThumb(end)).not.toHaveStyle("opacity: 1");
  await tabTo(end);
  await expectFocusVisible(end);
  await expect.element(getThumb(end)).toHaveStyle("opacity: 1");
  await expect.element(getThumb(start)).not.toHaveStyle("opacity: 1");
});

// The focus ring goes around the track, so only the place of the handle shows
// which value has focus.
test("keeps the handles of a range apart and in the track", async () => {
  const scope = page.getByRole("article", { name: "Text inside" });
  const group = scope.getByRole("group", { name: "Between" });
  const start = group.getByRole("slider", { name: "Minimum" });
  const end = group.getByRole("slider", { name: "Maximum" });
  const expectApart = () => {
    const track = getTrack(start).getBoundingClientRect();
    const startBox = getThumb(start).getBoundingClientRect();
    const endBox = getThumb(end).getBoundingClientRect();
    expect(startBox.left).toBeGreaterThan(track.left);
    expect(endBox.left - startBox.right).toBeGreaterThan(4);
    expect(endBox.right).toBeLessThan(track.right);
  };
  start.element().focus();
  await userEvent.keyboard("{Home}");
  end.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(end).toHaveValue("0");
  expectApart();
  for (const value of ["1", "2", "3"]) {
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(end).toHaveValue(value);
    expectApart();
  }
  await userEvent.keyboard("{End}");
  start.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(start).toHaveValue("100");
  expectApart();
});

test("follows a typed number and corrects it on blur", async () => {
  const scope = page.getByRole("article", { name: "Value input" });
  const field = scope.getByRole("spinbutton", { name: "Width" });
  const slider = scope.getByRole("slider", { name: "Width" });
  await field.fill("205");
  await expect.element(slider).toHaveValue("205");
  // The slider stays at the last number that it can have.
  await field.fill("203");
  await expect.element(field).toHaveValue(203);
  await expect.element(slider).toHaveValue("205");
  await userEvent.tab();
  await expect.element(field).toHaveValue(205);
  await field.fill("9000");
  await userEvent.keyboard("{Enter}");
  await expect.element(field).toHaveValue(400);
  await expect.element(slider).toHaveValue("400");
  await field.fill("");
  await userEvent.tab();
  await expect.element(field).toHaveValue(400);
});

// Browsers count steps in decimals, without the small errors of JavaScript.
test("has the value that it shows with calculated limits", async () => {
  const scope = page.getByRole("article", { name: "Calculated limits" });
  const price = scope.getByRole("slider", { name: "Highest price" });
  const priceInput = scope.getByRole("spinbutton", { name: "Highest price" });
  await expect.element(price).toHaveValue("1999");
  await expect.element(priceInput).toHaveValue(1999);
  price.element().focus();
  await userEvent.keyboard("{Home}{End}");
  await expect.element(price).toHaveValue("1999");
  await expect.element(priceInput).toHaveValue(1999);

  const position = scope.getByRole("slider", { name: "Position" });
  const text = (value: string) => scope.getByText(value, { exact: true });
  await expect.element(position).toHaveValue("10");
  await expect.element(text("10")).toBeVisible();
  position.element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(text("9.9583333")).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(position).toHaveValue("10");
  await expect.element(text("10")).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/9287#discussion_r5106003311
test("has a valid value with a calculated minimum", async () => {
  const strength = page.getByRole("slider", { name: "Strength" });
  await expect.element(strength).toHaveValue("0.3");
  await expect.element(strength).toBeValid();
  strength.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(strength).toHaveValue("0.4");
  await expect.element(strength).toBeValid();
  await userEvent.keyboard("{End}");
  await expect.element(strength).toHaveValue("1");
  await expect.element(strength).toBeValid();
});

test("submits the default values right after a form reset", async () => {
  const scope = page.getByRole("article", { name: "Range", exact: true });
  const start = scope.getByRole("slider", { name: "Minimum" });
  const end = scope.getByRole("slider", { name: "Maximum" });
  start.element().focus();
  await userEvent.keyboard("{Home}");
  end.element().focus();
  // The end goes to a value below the default of the start.
  await userEvent.keyboard("{Home}{ArrowRight}");
  await expect.element(scope.getByText("$0 – $10")).toBeVisible();
  await scope.getByRole("button", { name: "Reset and save" }).click();
  await expect.element(scope.getByText("Saved 120 to 480")).toBeVisible();
  await expect.element(scope.getByText("$120 – $480")).toBeVisible();
  await expect.element(start).toHaveValue("120");
  await expect.element(end).toHaveValue("480");
});

test("submits an editable range right after a form reset", async () => {
  const scope = page.getByRole("article", { name: "Editable range in a form" });
  const start = scope.getByRole("spinbutton", { name: "Minimum" });
  const end = scope.getByRole("spinbutton", { name: "Maximum" });
  await start.fill("0");
  // The end goes to a value below the default of the start.
  await end.fill("10");
  await expect
    .element(scope.getByRole("slider", { name: "Maximum" }))
    .toHaveValue("10");
  await scope.getByRole("button", { name: "Reset and save" }).click();
  await expect.element(scope.getByText("Saved 120 to 480")).toBeVisible();
  await expect.element(start).toHaveValue(120);
  await expect.element(end).toHaveValue(480);
});

test("stops the arrow keys in a value input at the other value", async () => {
  const scope = page.getByRole("article", { name: "Value inputs of a range" });
  const start = scope.getByRole("spinbutton", { name: "Minimum" });
  const end = scope.getByRole("spinbutton", { name: "Maximum" });
  await start.fill("69");
  await userEvent.keyboard("{ArrowUp}{ArrowUp}");
  await expect.element(start).toHaveValue(70);
  await end.fill("71");
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(end).toHaveValue(70);
  await start.fill("90");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(start).toHaveValue(70);
});
