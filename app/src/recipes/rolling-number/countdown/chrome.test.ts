import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  getDigitWindows,
  getShownDigits,
  pauseRolls,
} from "#app/test-utils/browser/rolling-number.ts";

beforeEach(() => {
  // Advance the timer on demand without pausing CSS animations or animation
  // frames.
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  return () => {
    vi.useRealTimers();
  };
});

test("starts, pauses, and resets the timer", async () => {
  await expect
    .element(page.getByRole("timer", { name: "Focus break" }))
    .toHaveTextContent("02:00");
  await page.getByRole("button", { name: "Start" }).click();
  await expect
    .element(page.getByRole("button", { name: "Pause" }))
    .toBeInTheDocument();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect
    .element(page.getByRole("button", { name: "Start" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("timer", { name: "Focus break" }))
    .toHaveTextContent("02:00");
});

test("rolls 00 down to 59 in one step", async () => {
  const timer = page.getByRole("timer", { name: "Focus break" });
  await expect.element(timer).toHaveTextContent("02:00");
  await page.getByRole("button", { name: "Start" }).click();
  await vi.advanceTimersByTimeAsync(1000);
  await expect.element(timer).toHaveTextContent("01:59");
  const [minutes, seconds] = timer.getByCss(".ui-rolling-number").elements();
  if (!minutes || !seconds) throw new Error("The timer has two numbers");
  // The ones of the minutes, and both digits of the seconds.
  expect(pauseRolls(timer.element(), 0.5)).toBe(3);
  const [, minuteOnes] = getDigitWindows(minutes);
  const [secondTens, secondOnes] = getDigitWindows(seconds);
  // A strip of 0 to 5 has 6 lines in each copy, so its middle copy starts at
  // line 18. The tens go back one line, from the 0 of the copy after the middle
  // one to the 5 of the middle copy.
  expect(secondTens?.base).toBe(6);
  expect(secondTens?.line).toBeGreaterThan(23);
  expect(secondTens?.line).toBeLessThan(24);
  expect(secondOnes?.line).toBeGreaterThan(39);
  expect(secondOnes?.line).toBeLessThan(40);
  expect(minuteOnes?.line).toBeGreaterThan(31);
  expect(minuteOnes?.line).toBeLessThan(32);
  pauseRolls(timer.element(), 1);
  expect(getShownDigits(minutes)).toBe("01");
  expect(getShownDigits(seconds)).toBe("59");
});

test("keeps the focus on the start button when the timer ends", async () => {
  const start = page.getByRole("button", { name: "Start" });
  start.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("button", { name: "Pause" }))
    .toHaveFocus();
  await vi.advanceTimersByTimeAsync(120_000);
  await expect
    .element(page.getByRole("timer", { name: "Focus break" }))
    .toHaveTextContent("00:00");
  await expect.element(start).toHaveAttribute("aria-disabled", "true");
  await expect.element(start).toHaveFocus();
});
