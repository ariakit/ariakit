import type { Locator } from "@playwright/test";
import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";

/** Returns the widths of the visual layer and the text layer of a number. */
function getLayerWidths(number: Locator) {
  return number.evaluate((element) => {
    const visual = element.querySelector(".ui-rolling-number-visual");
    const text = element.querySelector(".ui-rolling-number-text");
    return [visual, text].map((layer) =>
      Math.round(layer?.getBoundingClientRect().width ?? 0),
    );
  });
}

/**
 * Reads the width of each part that grows or shrinks at the start, the middle,
 * and the end of its transition, then ends the transitions.
 */
function getGrowingWidths(number: Locator) {
  return number.evaluate((element) => {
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
  });
}

withFramework(import.meta.dirname, async ({ framework, id, test }) => {
  test("grows and shrinks the parts that show and leave", async ({
    page,
    q,
  }) => {
    // A leaving part goes away on a timer 650 ms after the change, the 600 ms
    // width transition plus 50 ms. The paused clock holds that timer, so the
    // checks below can't race it on a slow runner.
    await page.clock.install();
    await page.goto(`/${framework}/previews/${id}/`);
    await page.waitForFunction(isPreviewHydrated);
    await page.clock.pauseAt(Date.now() + 1000);
    const number = page.locator(".ui-rolling-number").first();
    const parts = number.locator(".ui-rolling-number-part");
    await test.expect(number).toHaveText("980");
    await test.expect(parts).toHaveCount(3);
    await q.radio("Week").click();
    await test.expect(number).toHaveText("12.4K");
    // The hundreds leave while the decimal separator, the fraction, and the
    // unit show, and each of them is halfway at the middle of its transition.
    const widths = await getGrowingWidths(number);
    test.expect(widths).toHaveLength(4);
    for (const { start, middle, end } of widths) {
      test.expect(Math.abs(end - start)).toBeGreaterThan(4);
      test.expect(middle).toBeGreaterThan(Math.min(start, end));
      test.expect(middle).toBeLessThan(Math.max(start, end));
    }
    await test.expect(parts).toHaveCount(6);
    await page.clock.runFor(1000);
    await test.expect(parts).toHaveCount(5);
    const [visual, text] = await getLayerWidths(number);
    test.expect(visual).toBe(text);
  });

  test("leaves no parts behind after fast changes", async ({ page, q }) => {
    const number = page.locator(".ui-rolling-number").first();
    const parts = number.locator(".ui-rolling-number-part");
    for (const period of ["Week", "Month", "Year", "Day", "Year"]) {
      await q.radio(period).click();
    }
    await test.expect(number).toHaveText("1.2M");
    await test.expect(parts).toHaveCount(4);
    const [visual, text] = await getLayerWidths(number);
    test.expect(visual).toBe(text);
  });
});
