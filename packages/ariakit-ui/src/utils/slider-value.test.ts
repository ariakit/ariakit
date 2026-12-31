import { expect, test } from "vitest";
import {
  formatSliderValues,
  getDefaultSliderFormat,
  getNearestSliderValue,
  getSliderLargeStep,
  getSliderLimits,
  getSliderMarks,
  getSliderRatio,
  getSliderValueAt,
} from "./slider-value.ts";

const percent = { min: 0, max: 100, step: 1 } as const;

test("getSliderLimits falls back to the defaults of a native range input", () => {
  expect(getSliderLimits({})).toEqual(percent);
  expect(getSliderLimits({ min: "x", max: "", step: 0 })).toEqual(percent);
  expect(getSliderLimits({ min: "-5", max: 5, step: "any" })).toEqual({
    min: -5,
    max: 5,
    step: "any",
  });
});

test("getSliderLimits removes the error of calculated numbers", () => {
  expect(
    getSliderLimits({ min: 0.1 + 0.2, max: 19.99 * 100, step: 0.1 * 3 }),
  ).toEqual({ min: 0.3, max: 1999, step: 0.3 });
  const getMin = (min: number) => getSliderLimits({ min }).min;
  expect(getMin(-0.1 - 0.2)).toBe(-0.3);
  expect(getMin(5.1 - 5)).toBe(0.1);
  expect(getMin(100 - 99.7)).toBe(0.3);
  expect(getMin(0.3 - 0.1 * 3)).toBe(0);
  expect(getSliderLimits({ min: -1, max: 0.1 * 3 - 0.3 }).max).toBe(0);
  // These numbers have no error to remove.
  expect(getSliderLimits({ min: 1, max: 1e13 }).min).toBe(1);
  expect(getSliderLimits({ min: 1e-20, max: 1e-19 }).min).toBe(1e-20);
  expect(getMin(1 / 3)).toBe(1 / 3);
  expect(getMin(1 / 24)).toBe(1 / 24);
  expect(getMin(0.123456789)).toBe(0.123456789);
  expect(getMin(1_700_000_000_000_123)).toBe(1_700_000_000_000_123);
});

test("getSliderLargeStep returns whole steps near a tenth of the range", () => {
  const largeStep = (min: number, max: number, step: number | "any") =>
    getSliderLargeStep({ min, max, step });
  expect(largeStep(0, 100, 1)).toBe(10);
  expect(largeStep(0, 600, 10)).toBe(60);
  expect(largeStep(-20, 4, 1)).toBe(2);
  expect(largeStep(0, 5, 1)).toBe(1);
  expect(largeStep(0, 100, 30)).toBe(30);
  expect(largeStep(0, 1, "any")).toBe(0.1);
  expect(largeStep(10, 0, 1)).toBe(0);
});

test("getNearestSliderValue rounds like a native range input", () => {
  const nearest = (value: number, min: number, max: number, step: number) =>
    getNearestSliderValue(value, { min, max, step });
  expect(nearest(250, 0, 100, 1)).toBe(100);
  expect(nearest(-3, 0, 100, 1)).toBe(0);
  expect(nearest(43, 0, 100, 5)).toBe(45);
  expect(nearest(42.5, 0, 100, 5)).toBe(45);
  expect(nearest(0.15, 0, 1, 0.1)).toBe(0.2);
  expect(nearest(0.3, 0, 1, 0.1)).toBe(0.3);
  expect(nearest(10, 0, 10, 4)).toBe(8);
  expect(nearest(4, 1, 10, 4)).toBe(5);
  expect(nearest(5, 10, 0, 1)).toBe(10);
  expect(nearest(0.0000002, 0, 1, 1e-7)).toBe(2e-7);
  expect(getNearestSliderValue(1.234, { min: 0, max: 10, step: "any" })).toBe(
    1.234,
  );
});

test("getNearestSliderValue counts steps in decimals", () => {
  const last = (max: number, step: number, min = 0) =>
    getNearestSliderValue(max, { min, max, step });
  // The last step is the one that browsers reach.
  expect(last(19.99 * 100, 1)).toBe(1998);
  expect(last(0.99999999999, 1)).toBe(0);
  expect(last(0.3, 0.1)).toBe(0.3);
  expect(last(0.1 * 3, 0.1)).toBe(0.3);
  expect(last(10, 1 / 24)).toBe(10);
  expect(last(10, 1 / 60)).toBe(10);
  expect(last(100, 100 / 3)).toBe(66.6666666666667);
  expect(last(1.1, 0.1, 0.3)).toBe(1.1);
  expect(last(1e-100, 1e-101)).toBe(1e-100);
  expect(last(1e21, 1e20)).toBe(1e21);
  // The first step is the exact minimum.
  expect(getNearestSliderValue(0, { min: 1 / 3, max: 1, step: 0.1 })).toBe(
    1 / 3,
  );
  expect(getNearestSliderValue(Number.NaN, percent)).toBe(50);
  expect(getNearestSliderValue(Number.POSITIVE_INFINITY, percent)).toBe(100);
});

test("getDefaultSliderFormat shows the difference between two steps", () => {
  const write = (value: number, step: number | "any", min = 0, max = 100) => {
    const format = getDefaultSliderFormat({ min, max, step });
    return formatSliderValues([value], format, "en-US");
  };
  expect(write(1200, 1)).toBe("1,200");
  expect(write(0.0002, 0.0001)).toBe("0.0002");
  expect(write(0.00025, 0.00025)).toBe("0.00025");
  expect(write(1 / 24, 1 / 24)).toBe("0.0416667");
  expect(write(1.0005, 1, 0.0005)).toBe("1.0005");
  expect(write(100 / 3, "any")).toBe("33.333");
  expect(write(0.0002, "any", 0, 0.0004)).toBe("0.0002");
  expect(write(1 / 3, "any", 0, 0.5)).toBe("0.333");
  expect(write(1.0005, "any", 0.0005)).toBe("1.0005");
  expect(write(0, 1e-101)).toBe("0");
});

test("getSliderRatio stays between 0 and 1", () => {
  expect(getSliderRatio(25, percent)).toBe(0.25);
  expect(getSliderRatio(-1, percent)).toBe(0);
  expect(getSliderRatio(400, percent)).toBe(1);
  expect(getSliderRatio(Number.NaN, percent)).toBe(0);
  expect(getSliderRatio(5, { min: 5, max: 5, step: 1 })).toBe(0);
  expect(getSliderValueAt(0.5, { min: 0, max: 5, step: 1 })).toBe(3);
});

test("formatSliderValues writes one value or a range", () => {
  const usd = {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  } as const;
  expect(formatSliderValues([], usd, "en-US")).toBe("");
  expect(formatSliderValues([120], usd, "en-US")).toBe("$120");
  expect(formatSliderValues([120, 480], usd, "en-US")).toBe("$120 – $480");
  expect(formatSliderValues([120, 120], usd, "en-US")).toBe("$120");
  expect(formatSliderValues([120.1, 120.2], usd, "en-US")).toBe("$120");
  const pixels = (value: number) => `${value}px`;
  expect(formatSliderValues([4], pixels)).toBe("4px");
  expect(formatSliderValues([4, 8], pixels)).toBe("4px – 8px");
  expect(formatSliderValues([4, 4], pixels)).toBe("4px");
});

test("getSliderMarks makes a scale with small, medium, and large marks", () => {
  const marks = getSliderMarks({ min: 0, max: 2, step: 0.1 }, 0.1, 1);
  expect(marks).toHaveLength(21);
  expect(marks[3]).toEqual({ value: 0.3, ratio: 0.15, size: "small" });
  const values = (size: string) =>
    marks.filter((mark) => mark.size === size).map((mark) => mark.value);
  expect(values("medium")).toEqual([0.5, 1.5]);
  expect(values("large")).toEqual([0, 1, 2]);
  expect(getSliderMarks(percent, 0)).toEqual([]);
  expect(getSliderMarks({ min: 3, max: 3, step: 1 }, 1)).toEqual([]);
  // The last mark stays in the range when the step does not reach the end.
  expect(
    getSliderMarks({ min: 16, max: 21, step: 1 }, 2).map(({ value }) => value),
  ).toEqual([16, 18, 20]);
  // The last mark is on the track, also when its number is a little larger.
  const calculated = { min: 0, max: 0.99999999999, step: 1 };
  expect(getSliderMarks(calculated, 1).at(-1)?.ratio).toBe(1);
  const tiny = { min: 0, max: 1e-100, step: 1e-101 };
  expect(getSliderMarks(tiny, 1e-101).at(-1)?.value).toBe(1e-100);
});
