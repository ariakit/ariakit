import { expect, test } from "vitest";
import type { RollingNumberValue } from "./rolling-number-parts.ts";
import {
  getRollingNumberParts,
  getRollingPositions,
} from "./rolling-number-parts.ts";

/** Returns the roll position of a digit for a change, keyed by place value. */
function getPosition(
  from: RollingNumberValue,
  to: RollingNumberValue,
  key = "i0",
) {
  const positions = getRollingPositions(
    getRollingNumberParts(from, { locales: "en-US" }),
    getRollingNumberParts(to, { locales: "en-US" }),
  );
  return positions[key];
}

// Values beyond Number precision would compare as equal, and a digit would take
// the shorter way around instead of the way of the change.
test.each<[RollingNumberValue, RollingNumberValue, number]>([
  // 1 rolls up through 2 to 8 to reach 9.
  [BigInt("1000000000000000000001"), BigInt("1000000000000000000009"), 9],
  ["1000000000000000000001", "1000000000000000000009", 9],
  ["-1000000000000000000001", "-1000000000000000000009", 9],
  ["0x3635C9ADC5DEA00001", "0x3635C9ADC5DEA00009", 9],
  ["0o154327115334273650000001", "0o154327115334273650000011", 9],
  [
    "0b1101100011010111001001101011011100010111011110101000000000000000000001",
    "0b1101100011010111001001101011011100010111011110101000000000000000001001",
    9,
  ],
  // 9 rolls down through 8 to 2 to reach 1.
  [BigInt("1000000000000000000009"), BigInt("1000000000000000000001"), 1],
  ["1000000000000000000009", "1000000000000000000001", 1],
  // The value of the exponent counts.
  [BigInt("1000000000000000000001"), "1.000000000000000000009e21", 9],
])(
  "rolls the ones from %s to %s by the change of the absolute value",
  (from, to, position) => {
    expect(getPosition(from, to)).toBe(position);
  },
);

test("rolls numbers by the change of the absolute value", () => {
  // 9 to 10 and -9 to -10 roll up, and 10 to 9 rolls down.
  expect(getPosition(9, 10)).toBe(10);
  expect(getPosition(-9, -10)).toBe(10);
  expect(getPosition(10, 9)).toBe(-1);
  expect(getPosition(0, 0)).toBe(0);
  expect(getPosition(0, 6)).toBe(6);
  // The first fraction digit rolls from 0 up to 9, and from 9 down to 1, so
  // leading zeros and the sign of the exponent count.
  expect(getPosition(0.09, 0.9, "f0")).toBe(9);
  expect(getPosition("0.9", "1e-1", "f0")).toBe(1);
});

test("compares values that differ only in trailing zeros as equal", () => {
  const from = getRollingNumberParts("1.50", { locales: "en-US" });
  const to = getRollingNumberParts("1.5", {
    locales: "en-US",
    format: { maximumFractionDigits: 0 },
  });
  // 1.50 and 1.5 are equal, so 1 takes the shorter way up to 2.
  expect(to.text).toBe("2");
  expect(getRollingPositions(from, to)).toEqual({ i0: 2 });
});
