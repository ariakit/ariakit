import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { movePointer } from "#app/test-utils/browser/pointer.ts";
import type { DigitWindow } from "#app/test-utils/browser/rolling-number.ts";
import {
  clickRepeatedly,
  getDigitWindows,
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/browser/rolling-number.ts";

// The digit strip has seven copies of 0 to 9, and a digit at rest shows its
// line in the middle copy, which starts at line 30.
const MIDDLE_COPY = 30;

/** Returns where a window is in the glyphs of one copy of its strip. */
function getGlyphPosition(digit?: DigitWindow) {
  if (!digit) return Number.NaN;
  return ((digit.line % digit.base) + digit.base) % digit.base;
}

test("shows the value at rest on page load", async () => {
  const number = page.getByCss(".ui-rolling-number");
  await expect.element(number).toHaveTextContent("1,299");
  expect(getShownDigits(number.element())).toBe("1299");
  const animations = number.element().getAnimations({ subtree: true }).length;
  expect(animations).toBe(0);
});

test("rolls 9 up to 0 and 0 down to 9 in one step", async () => {
  const number = page.getByCss(".ui-rolling-number");
  await page.getByRole("button", { name: "Follow" }).click();
  await expect.element(number).toHaveTextContent("1,300");
  expect(pauseRolls(number.element(), 0.5)).toBe(3);
  const up = getDigitWindows(number.element());
  // The hundreds roll from 2 to 3. The tens and the ones roll from the 9 of the
  // copy before the middle one to the 0 of the middle copy.
  const [thousands, hundreds, tens, ones] = up;
  expect(thousands?.line).toBe(MIDDLE_COPY + 1);
  expect(hundreds?.line).toBeGreaterThan(MIDDLE_COPY + 2);
  expect(hundreds?.line).toBeLessThan(MIDDLE_COPY + 3);
  for (const digit of [tens, ones]) {
    expect(digit?.line).toBeGreaterThan(MIDDLE_COPY - 1);
    expect(digit?.line).toBeLessThan(MIDDLE_COPY);
  }
  pauseRolls(number.element(), 1);
  expect(getShownDigits(number.element())).toBe("1300");

  await page.getByRole("button", { name: "Unfollow" }).click();
  await expect.element(number).toHaveTextContent("1,299");
  expect(pauseRolls(number.element(), 0.5)).toBe(3);
  const [, , down] = getDigitWindows(number.element());
  // The 0 of the copy after the middle one rolls to the 9 of the middle copy.
  expect(down?.line).toBeGreaterThan(MIDDLE_COPY + 9);
  expect(down?.line).toBeLessThan(MIDDLE_COPY + 10);
  pauseRolls(number.element(), 1);
  expect(getShownDigits(number.element())).toBe("1299");
});

test("continues a roll from where the strip is", async () => {
  const number = page.getByCss(".ui-rolling-number");
  await page.getByRole("button", { name: "Follow" }).click();
  await expect.element(number).toHaveTextContent("1,300");
  pauseRolls(number.element(), 0.5);
  const [, , , before] = getDigitWindows(number.element());
  await page.getByRole("button", { name: "Unfollow" }).click();
  await expect.element(number).toHaveTextContent("1,299");
  // The new roll of the ones starts at the glyph where the paused roll stopped.
  // The strip may move by whole copies, which show the same glyphs.
  pauseRolls(number.element(), 0);
  const [, , , after] = getDigitWindows(number.element());
  expect(getGlyphPosition(after)).toBeCloseTo(getGlyphPosition(before), 2);
  pauseRolls(number.element(), 1);
  expect(getShownDigits(number.element())).toBe("1299");
});

test("changes the digits at once with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const number = page.getByCss(".ui-rolling-number");
  await page.getByRole("button", { name: "Follow" }).click();
  await expect.element(number).toHaveTextContent("1,300");
  const animations = number.element().getAnimations({ subtree: true }).length;
  expect(animations).toBe(0);
  expect(getShownDigits(number.element())).toBe("1300");
});

test("selects the number as text", async () => {
  const number = page.getByCss(".ui-rolling-number");
  // A drag over the number, from its start edge to its end edge. A double click
  // would stop at the comma in Firefox, as it does in any text.
  const box = getBox(number);
  const y = box.y + box.height / 2;
  const start = { x: box.left + 1, y };
  const end = { x: box.right - 1, y };
  await userEvent.pointer({ coords: start, keys: "[MouseLeft>]" });
  await movePointer(start, end, 5);
  await userEvent.pointer("[/MouseLeft]");
  const selection = getSelection()?.toString() ?? "";
  expect(selection).toBe("1,299");
});

test("keeps the strip in the window under fast changes", async () => {
  const number = page.getByCss(".ui-rolling-number");
  // About 30 follows and unfollows per second, so each roll reverses the roll
  // before it.
  const lines = await clickRepeatedly({
    button: page.getByRole("button", { name: "Follow" }),
    number,
    clicks: 41,
    interval: 33,
  });
  await expect.element(number).toHaveTextContent("1,300");
  expect(getShownDigits(number.element())).toBe("1300");
  // The strip has 70 lines, and the window shows the line at the top and the
  // next one while it rolls.
  expect(lines.min).toBeGreaterThanOrEqual(0);
  expect(lines.max).toBeLessThanOrEqual(69);
});
