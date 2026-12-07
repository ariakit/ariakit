import { withFramework } from "#app/test-utils/preview.ts";
import type { DigitWindow } from "#app/test-utils/rolling-number.ts";
import {
  clickRepeatedly,
  getDigitWindows,
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/rolling-number.ts";

// The digit strip has seven copies of 0 to 9, and a digit at rest shows its
// line in the middle copy, which starts at line 30.
const MIDDLE_COPY = 30;

/** Returns where a window is in the glyphs of one copy of its strip. */
function getGlyphPosition(digit?: DigitWindow) {
  if (!digit) return Number.NaN;
  return ((digit.line % digit.base) + digit.base) % digit.base;
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("shows the value at rest on page load", async ({ page }) => {
    const number = page.locator(".ui-rolling-number");
    await test.expect(number).toHaveText("1,299");
    test.expect(await getShownDigits(number)).toBe("1299");
    const animations = await number.evaluate(
      (element) => element.getAnimations({ subtree: true }).length,
    );
    test.expect(animations).toBe(0);
  });

  test("rolls 9 up to 0 and 0 down to 9 in one step", async ({ page, q }) => {
    const number = page.locator(".ui-rolling-number");
    await q.button("Follow").click();
    await test.expect(number).toHaveText("1,300");
    test.expect(await pauseRolls(number, 0.5)).toBe(3);
    const up = await getDigitWindows(number);
    // The hundreds roll from 2 to 3. The tens and the ones roll from the 9 of
    // the copy before the middle one to the 0 of the middle copy.
    const [thousands, hundreds, tens, ones] = up;
    test.expect(thousands?.line).toBe(MIDDLE_COPY + 1);
    test.expect(hundreds?.line).toBeGreaterThan(MIDDLE_COPY + 2);
    test.expect(hundreds?.line).toBeLessThan(MIDDLE_COPY + 3);
    for (const digit of [tens, ones]) {
      test.expect(digit?.line).toBeGreaterThan(MIDDLE_COPY - 1);
      test.expect(digit?.line).toBeLessThan(MIDDLE_COPY);
    }
    await pauseRolls(number, 1);
    test.expect(await getShownDigits(number)).toBe("1300");

    await q.button("Unfollow").click();
    await test.expect(number).toHaveText("1,299");
    test.expect(await pauseRolls(number, 0.5)).toBe(3);
    const [, , down] = await getDigitWindows(number);
    // The 0 of the copy after the middle one rolls to the 9 of the middle copy.
    test.expect(down?.line).toBeGreaterThan(MIDDLE_COPY + 9);
    test.expect(down?.line).toBeLessThan(MIDDLE_COPY + 10);
    await pauseRolls(number, 1);
    test.expect(await getShownDigits(number)).toBe("1299");
  });

  test("continues a roll from where the strip is", async ({ page, q }) => {
    const number = page.locator(".ui-rolling-number");
    await q.button("Follow").click();
    await test.expect(number).toHaveText("1,300");
    await pauseRolls(number, 0.5);
    const [, , , before] = await getDigitWindows(number);
    await q.button("Unfollow").click();
    await test.expect(number).toHaveText("1,299");
    // The new roll of the ones starts at the glyph where the paused roll
    // stopped. The strip may move by whole copies, which show the same glyphs.
    await pauseRolls(number, 0);
    const [, , , after] = await getDigitWindows(number);
    test
      .expect(getGlyphPosition(after))
      .toBeCloseTo(getGlyphPosition(before), 2);
    await pauseRolls(number, 1);
    test.expect(await getShownDigits(number)).toBe("1299");
  });

  test("changes the digits at once with reduced motion", async ({
    page,
    q,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const number = page.locator(".ui-rolling-number");
    await q.button("Follow").click();
    await test.expect(number).toHaveText("1,300");
    const animations = await number.evaluate(
      (element) => element.getAnimations({ subtree: true }).length,
    );
    test.expect(animations).toBe(0);
    test.expect(await getShownDigits(number)).toBe("1300");
  });

  test("selects the number as text", async ({ page }) => {
    const number = page.locator(".ui-rolling-number");
    // A drag over the number, from its start edge to its end edge. A double
    // click would stop at the comma in Firefox, as it does in any text.
    const box = await number.boundingBox();
    if (!box) throw new Error("The number has no box");
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 1, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 1, y, { steps: 5 });
    await page.mouse.up();
    const selection = await page.evaluate(
      () => getSelection()?.toString() ?? "",
    );
    test.expect(selection).toBe("1,299");
  });

  test("keeps the strip in the window under fast changes", async ({
    page,
    q,
  }) => {
    const number = page.locator(".ui-rolling-number");
    // About 30 follows and unfollows per second, so each roll reverses the roll
    // before it.
    const lines = await clickRepeatedly({
      button: q.button("Follow"),
      number,
      clicks: 41,
      interval: 33,
    });
    await test.expect(number).toHaveText("1,300");
    test.expect(await getShownDigits(number)).toBe("1300");
    // The strip has 70 lines, and the window shows the line at the top and the
    // next one while it rolls.
    test.expect(lines.min).toBeGreaterThanOrEqual(0);
    test.expect(lines.max).toBeLessThanOrEqual(69);
  });
});
