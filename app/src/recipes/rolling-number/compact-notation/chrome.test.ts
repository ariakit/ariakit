import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

/** Returns the widths of the visual layer and the text layer of a number. */
function getLayerWidths(number: Locator) {
  const element = number.element();
  const visual = element.querySelector(".ui-rolling-number-visual");
  const text = element.querySelector(".ui-rolling-number-text");
  return [visual, text].map((layer) =>
    Math.round(layer?.getBoundingClientRect().width ?? 0),
  );
}

/**
 * Reads the width of each part that grows or shrinks at the start, the middle,
 * and the end of its transition, then ends the transitions.
 */
function getGrowingWidths(number: Locator) {
  const element = number.element();
  const transitions = element
    .getAnimations({ subtree: true })
    .filter(
      (animation): animation is CSSTransition =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === "grid-template-columns",
    );
  const getWidths = (fraction: number) => {
    return transitions.map((transition) => {
      const duration = Number(transition.effect?.getTiming().duration ?? 0);
      transition.pause();
      transition.currentTime = duration * fraction;
      const effect = transition.effect;
      if (!(effect instanceof KeyframeEffect)) return 0;
      return effect.target?.getBoundingClientRect().width ?? 0;
    });
  };
  const [start, middle, end] = [0, 0.5, 1].map(getWidths);
  for (const transition of transitions) {
    transition.finish();
  }
  return transitions.map((_, index) => ({
    start: start?.[index] ?? 0,
    middle: middle?.[index] ?? 0,
    end: end?.[index] ?? 0,
  }));
}

test("grows and shrinks the parts that show and leave", async ({
  onTestFinished,
}) => {
  // A leaving part goes away on a timer 650 ms after the change, the 600 ms
  // width transition plus 50 ms. The paused clock holds that timer, so the
  // checks below can't race it on a slow runner.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const number = page.getByCss(".ui-rolling-number").first();
  const parts = number.getByCss(".ui-rolling-number-part");
  await expect.element(number).toHaveTextContent("980");
  await expect.element(parts).toHaveLength(3);
  await page.getByRole("radio", { name: "Week" }).click();
  await expect.element(number).toHaveTextContent("12.4K");
  // The hundreds leave while the decimal separator, the fraction, and the unit
  // show, and each of them is halfway at the middle of its transition.
  const widths = getGrowingWidths(number);
  expect(widths).toHaveLength(4);
  for (const { start, middle, end } of widths) {
    expect(Math.abs(end - start)).toBeGreaterThan(4);
    expect(middle).toBeGreaterThan(Math.min(start, end));
    expect(middle).toBeLessThan(Math.max(start, end));
  }
  await expect.element(parts).toHaveLength(6);
  await vi.advanceTimersByTimeAsync(1000);
  await expect.element(parts).toHaveLength(5);
  const [visual, text] = getLayerWidths(number);
  expect(visual).toBe(text);
});

test("leaves no parts behind after fast changes", async () => {
  const number = page.getByCss(".ui-rolling-number").first();
  const parts = number.getByCss(".ui-rolling-number-part");
  for (const period of ["Week", "Month", "Year", "Day", "Year"]) {
    await page.getByRole("radio", { name: period }).click();
  }
  await expect.element(number).toHaveTextContent("1.2M");
  await expect.element(parts).toHaveLength(4);
  const [visual, text] = getLayerWidths(number);
  expect(visual).toBe(text);
});

test("changes the units with the period", async () => {
  await expect.element(page.getByText("980")).toBeInTheDocument();
  await page.getByRole("radio", { name: "Week" }).click();
  await expect.element(page.getByText("12.4K")).toBeInTheDocument();
  await page.getByRole("radio", { name: "Year" }).click();
  await expect.element(page.getByText("1.2M")).toBeInTheDocument();
});
