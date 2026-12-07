import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import {
  getDigitWindows,
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/rolling-number.ts";

withFramework(import.meta.dirname, async ({ framework, id, test }) => {
  test("rolls 00 down to 59 in one step", async ({ page, q }) => {
    // The clock moves the interval of the timer on demand.
    await page.clock.install();
    await page.goto(`/${framework}/previews/${id}/`);
    await page.waitForFunction(isPreviewHydrated);
    const timer = q.timer("Focus break");
    await test.expect(timer).toHaveText("02:00");
    await q.button("Start").click();
    await page.clock.runFor(1000);
    await test.expect(timer).toHaveText("01:59");
    const [minutes, seconds] = await timer.locator(".ui-rolling-number").all();
    if (!minutes || !seconds) throw new Error("The timer has two numbers");
    // The ones of the minutes, and both digits of the seconds.
    test.expect(await pauseRolls(timer, 0.5)).toBe(3);
    const [, minuteOnes] = await getDigitWindows(minutes);
    const [secondTens, secondOnes] = await getDigitWindows(seconds);
    // A strip of 0 to 5 has 6 lines in each copy, so its middle copy starts at
    // line 18. The tens go back one line, from the 0 of the copy after the
    // middle one to the 5 of the middle copy.
    test.expect(secondTens?.base).toBe(6);
    test.expect(secondTens?.line).toBeGreaterThan(23);
    test.expect(secondTens?.line).toBeLessThan(24);
    test.expect(secondOnes?.line).toBeGreaterThan(39);
    test.expect(secondOnes?.line).toBeLessThan(40);
    test.expect(minuteOnes?.line).toBeGreaterThan(31);
    test.expect(minuteOnes?.line).toBeLessThan(32);
    await pauseRolls(timer, 1);
    test.expect(await getShownDigits(minutes)).toBe("01");
    test.expect(await getShownDigits(seconds)).toBe("59");
  });

  test("keeps the focus on the start button when the timer ends", async ({
    page,
    q,
  }) => {
    // The clock runs the two minutes of the timer at once.
    await page.clock.install();
    await page.goto(`/${framework}/previews/${id}/`);
    await page.waitForFunction(isPreviewHydrated);
    await q.button("Start").press("Enter");
    await test.expect(q.button("Pause")).toBeFocused();
    await page.clock.runFor(120_000);
    await test.expect(q.timer("Focus break")).toHaveText("00:00");
    const start = q.button("Start");
    await test.expect(start).toHaveAttribute("aria-disabled", "true");
    await test.expect(start).toBeFocused();
  });
});
