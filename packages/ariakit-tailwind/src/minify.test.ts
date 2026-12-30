import { expect, test } from "vitest";
import { minifyValue } from "./minify.ts";

test.each([
  // Whitespace
  ["oklch(from var(--a) l c h / 1)", "oklch(from var(--a) l c h/1)"],
  ["max(1, 2, calc(l + .1))", "max(1,2,calc(l + .1))"],
  ["var(--a, ) var(--b,)", "var(--a, ) var(--b,)"],
  ["0 0 2px black, 0 0 1px red", "0 0 2px black,0 0 1px red"],
  ['"a  b" (', undefined],
  // Redundant parens
  ["calc((l * 2) + (c * 3))", "calc(l*2 + c*3)"],
  ["calc((l + c) + h)", "calc(l + c + h)"],
  ["calc(l - (c * 2))", "calc(l - c*2)"],
  ["calc(((l + 1)))", "calc(l + 1)"],
  ["calc(l * (c * h))", "calc(l*c*h)"],
  ["calc((l) / (2))", "calc(l/2)"],
  ["min((l + c), (2 - l))", "min(l + c,2 - l)"],
  ["calc(l * (max(c, h)))", "calc(l*max(c,h))"],
  // Parens that change the math
  ["calc((l + c) * h)", "calc((l + c)*h)"],
  ["calc(l * (c - h))", "calc(l*(c - h))"],
  ["calc(l - (c + h))", "calc(l - (c + h))"],
  ["calc(l - (c - h))", "calc(l - (c - h))"],
  ["calc(l / (c * h))", "calc(l/(c*h))"],
  ["calc(l / (c / h))", "calc(l/(c/h))"],
  ["calc(1 - (l * (c + h)))", "calc(1 - l*(c + h))"],
  // The browser puts the text of a fallback in place of the var
  ["calc(l * var(--a, (c + h)))", "calc(l*var(--a,(c + h)))"],
  ["calc(l * var(--a, ((c * 2) + h)))", "calc(l*var(--a,(c*2 + h)))"],
  ["calc(l * var(--a, (c)))", "calc(l*var(--a,c))"],
  ["(l + c)", "(l + c)"],
  // Parens that aren't math
  [
    "if((style(--a: 1) or style(--b: 1)) and style(--c: 1): 1; else: 2)",
    "if((style(--a: 1) or style(--b: 1)) and style(--c: 1): 1; else: 2)",
  ],
  ["--value(number, [*])", "--value(number,[*])"],
  ["calc(1 * --value(number))", "calc(1* --value(number))"],
])("minifies %s", (value, expected) => {
  if (expected == null) {
    expect(() => minifyValue(value)).toThrow();
    return;
  }
  expect(minifyValue(value)).toBe(expected);
});
