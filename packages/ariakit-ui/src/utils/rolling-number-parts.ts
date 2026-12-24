/**
 * A value that `Intl.NumberFormat` formats. A decimal string keeps its
 * precision.
 */
export type RollingNumberValue = number | bigint | `${number}`;

/**
 * The largest digit for each place value, where `0` is the ones place, `1` the
 * tens, and `-1` the first digit after the decimal separator. Places that are
 * not set go up to `9`.
 * @example
 * // The tens of seconds in a clock go from 0 to 5.
 * const digits = { 1: { max: 5 } };
 */
export type RollingNumberDigits = Partial<Record<number, { max: number }>>;

/**
 * Where a part is in the formatted value: before the first digit, from the
 * first digit to the last, or after the last digit.
 */
export type RollingNumberZone = "start" | "run" | "end";

interface RollingNumberPartBase {
  /**
   * A key that stays the same while the part has the same place in the value,
   * such as `i0` for the ones digit, `f0` for the first fraction digit, and
   * `g3` for the group separator before the hundreds.
   */
  key: string;
  zone: RollingNumberZone;
  /** The text of the part. */
  text: string;
}

export interface RollingNumberDigitPart extends RollingNumberPartBase {
  type: "digit";
  /** The digit, from `0` to `base - 1`. */
  digit: number;
  /** The number of digits in the strip of this place. */
  base: number;
  /** The glyphs of the numbering system, from `0` to `base - 1`. */
  glyphs: readonly string[];
}

export interface RollingNumberSymbolPart extends RollingNumberPartBase {
  type: "symbol";
}

export type RollingNumberPart =
  | RollingNumberDigitPart
  | RollingNumberSymbolPart;

export interface RollingNumberParts {
  /** The value that was formatted. */
  value: RollingNumberValue;
  /** The formatted value. */
  text: string;
  /** The parts of the formatted value, in order. */
  parts: RollingNumberPart[];
}

export interface GetRollingNumberPartsOptions {
  /** `Intl.NumberFormat` options, such as `{ style: "currency" }`. */
  format?: Intl.NumberFormatOptions;
  /** The locales of the formatter. */
  locales?: Intl.LocalesArgument;
  /** The largest digit for each place value. */
  digits?: RollingNumberDigits;
}

export interface GetRollingPositionsOptions {
  /**
   * The direction of the roll: digits roll up when it is positive, down when it
   * is negative, and the shorter way when it is `0`. Defaults to the sign of
   * the change of the absolute value, so `-9` to `-10` rolls up.
   */
  trend?: number;
}

const MAX_CACHED_FORMATTERS = 100;
const formatters = new Map<string, Intl.NumberFormat>();
const glyphsByNumberingSystem = new Map<string, readonly string[]>();

/** Returns a cached formatter, as creating one is slow. */
function getFormatter(
  locales?: Intl.LocalesArgument,
  format?: Intl.NumberFormatOptions,
) {
  // Intl.Locale objects serialize as {}, so they become tags first.
  const localeList = locales == null ? [] : [locales].flat();
  const key = JSON.stringify([localeList.map(String), format]);
  let formatter = formatters.get(key);
  if (formatter) return formatter;
  if (formatters.size >= MAX_CACHED_FORMATTERS) {
    formatters.clear();
  }
  formatter = new Intl.NumberFormat(locales, format);
  formatters.set(key, formatter);
  return formatter;
}

/** Returns the glyphs of the digits 0 to 9 in a numbering system. */
function getGlyphs(numberingSystem: string) {
  let glyphs = glyphsByNumberingSystem.get(numberingSystem);
  if (glyphs) return glyphs;
  const formatter = new Intl.NumberFormat(`en-u-nu-${numberingSystem}`, {
    useGrouping: false,
  });
  glyphs = Array.from({ length: 10 }, (_, digit) => formatter.format(digit));
  glyphsByNumberingSystem.set(numberingSystem, glyphs);
  return glyphs;
}

/** Returns the number of digits in the strip of a place value. */
function getBase(digits: RollingNumberDigits | undefined, place: number) {
  const max = digits?.[place]?.max;
  if (max == null) return 10;
  return Math.min(Math.max(Math.trunc(max), 1), 9) + 1;
}

function getZone(
  index: number,
  first: number,
  last: number,
): RollingNumberZone {
  if (index < first) return "start";
  if (index > last) return "end";
  return "run";
}

/**
 * Formats a value and splits it into parts keyed by place value, so a digit
 * keeps its key when the value changes. It has no state, so it works in a
 * Server Component.
 * @example
 * const { text, parts } = getRollingNumberParts(1234.5, {
 *   format: { style: "currency", currency: "USD" },
 * });
 * // text: "$1,234.50"
 * // parts: currency1, i3, g3, i2, i1, i0, decimal1, f0, f1
 */
export function getRollingNumberParts(
  value: RollingNumberValue,
  options: GetRollingNumberPartsOptions = {},
): RollingNumberParts {
  const formatter = getFormatter(options.locales, options.format);
  // A text works too, but the types of a `lib` before ES2023 refuse it.
  const formatParts = formatter.formatToParts(value as number | bigint);
  const glyphs = getGlyphs(formatter.resolvedOptions().numberingSystem);
  // Count integer places down to zero so digits align from the right.
  let place = 0;
  for (const part of formatParts) {
    if (part.type !== "integer") continue;
    place += Array.from(part.value).length;
  }
  let fractionIndex = 0;
  const counts = new Map<string, number>();
  const parts: RollingNumberPart[] = [];
  // The zone of each part is known once the last digit is found.
  const pushSymbol = (key: string, text: string) => {
    parts.push({ type: "symbol", key, zone: "run", text });
  };
  for (const part of formatParts) {
    if (part.type === "integer" || part.type === "fraction") {
      // Code points, so a digit outside the BMP stays one glyph.
      for (const glyph of part.value) {
        let key = "";
        let digitPlace = 0;
        if (part.type === "integer") {
          place -= 1;
          digitPlace = place;
          key = `i${place}`;
        } else {
          digitPlace = -(fractionIndex + 1);
          key = `f${fractionIndex}`;
          fractionIndex += 1;
        }
        const digit = glyphs.indexOf(glyph);
        if (digit < 0) {
          pushSymbol(key, glyph);
          continue;
        }
        const placeBase = getBase(options.digits, digitPlace);
        // A digit above the largest digit of its place gets a full strip.
        const base = digit < placeBase ? placeBase : 10;
        parts.push({
          type: "digit",
          key,
          zone: "run",
          text: glyph,
          digit,
          base,
          glyphs: glyphs.slice(0, base),
        });
      }
      continue;
    }
    if (part.type === "group") {
      pushSymbol(`g${place}`, part.value);
      continue;
    }
    const count = (counts.get(part.type) ?? 0) + 1;
    counts.set(part.type, count);
    pushSymbol(`${part.type}${count}`, part.value);
  }
  const types = parts.map((part) => part.type);
  const first = types.indexOf("digit");
  const last = types.lastIndexOf("digit");
  for (const [index, part] of parts.entries()) {
    part.zone = getZone(index, first, last);
  }
  const text = formatParts.map((part) => part.value).join("");
  return { value, text, parts };
}

// A decimal value: an optional sign, the digits before and after the point, and
// an optional exponent, as in "-1.25e3".
const DECIMAL_PATTERN = /^[+-]?(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;
// A hex, octal, or binary integer string, as in "0x1f".
const NON_DECIMAL_INTEGER_PATTERN = /^0(?:x[\da-f]+|o[0-7]+|b[01]+)$/i;

interface Magnitude {
  /**
   * The significant digits of the absolute value, without leading or trailing
   * zeros. Empty for zero.
   */
  digits: string;
  /** The place of the first significant digit, so `0.digits × 10^exponent`. */
  exponent: number;
}

/**
 * Returns the absolute value as its significant digits and an exponent, so a
 * `bigint` or a numeric string beyond `Number` precision keeps every digit.
 * Returns `null` for a value that isn't a finite decimal, such as `Infinity`.
 */
function getMagnitude(value: RollingNumberValue): Magnitude | null {
  let text = String(value).trim();
  // BigInt reads a hex, octal, or binary string exactly.
  if (NON_DECIMAL_INTEGER_PATTERN.test(text)) {
    text = String(BigInt(text));
  }
  const match = DECIMAL_PATTERN.exec(text);
  if (!match) return null;
  const [, whole = "", fraction = "", exponent = "0"] = match;
  if (!whole && !fraction) return null;
  const allDigits = whole + fraction;
  const first = allDigits.search(/[1-9]/);
  if (first < 0) {
    return { digits: "", exponent: 0 };
  }
  // Scan once to avoid regex backtracking on long runs of trailing zeros.
  let last = allDigits.length - 1;
  while (allDigits[last] === "0") {
    last -= 1;
  }
  const digits = allDigits.slice(first, last + 1);
  return { digits, exponent: whole.length - first + Number(exponent) };
}

/** Compares two magnitudes: `1` when `a` is larger, `-1` when it's smaller. */
function compareMagnitudes(a: Magnitude, b: Magnitude) {
  if (!a.digits || !b.digits) {
    return Math.sign(a.digits.length) - Math.sign(b.digits.length);
  }
  if (a.exponent !== b.exponent) {
    return Math.sign(a.exponent - b.exponent);
  }
  // Without trailing zeros, the order of the digit strings is the order of the
  // values.
  if (a.digits === b.digits) return 0;
  return a.digits > b.digits ? 1 : -1;
}

/**
 * Returns the default trend of a change: `1` when the absolute value grows,
 * `-1` when it shrinks, and `0` when it stays the same.
 */
function getRollingTrend(
  previous: RollingNumberValue,
  next: RollingNumberValue,
) {
  const previousMagnitude = getMagnitude(previous);
  const nextMagnitude = getMagnitude(next);
  if (!previousMagnitude || !nextMagnitude) {
    return Math.sign(Math.abs(Number(next)) - Math.abs(Number(previous)));
  }
  return compareMagnitudes(nextMagnitude, previousMagnitude);
}

/** Returns the steps from one digit to another, up and around the strip. */
function getUpSteps(from: number, to: number, base: number) {
  return (((to - from) % base) + base) % base;
}

/** Returns the signed steps from one digit to another. */
function getSteps(from: number, to: number, base: number, trend: number) {
  if (from === to) return 0;
  if (trend > 0) return getUpSteps(from, to, base);
  if (trend < 0) return -getUpSteps(to, from, base);
  // The shorter way around, and up for a tie.
  const up = getUpSteps(from, to, base);
  if (up <= base - up) return up;
  return up - base;
}

/**
 * Returns the roll position of each digit of `to` for a change from `from`,
 * keyed by place value. The positions of `from` are its digits. A digit rolls
 * through every digit between the two, in the direction of the trend, so `9` to
 * `0` is `+1`, not `-9`. A digit that only `to` has starts at its digit. Pass
 * the positions to `$position` on each digit.
 * @example
 * const monthly = getRollingNumberParts(24);
 * const yearly = getRollingNumberParts(19);
 * getRollingPositions(monthly, yearly); // { i1: 1, i0: -1 }
 */
export function getRollingPositions(
  from: RollingNumberParts,
  to: RollingNumberParts,
  options: GetRollingPositionsOptions = {},
) {
  const trend = options.trend ?? getRollingTrend(from.value, to.value);
  const fromDigits = new Map<string, RollingNumberDigitPart>();
  for (const part of from.parts) {
    if (part.type !== "digit") continue;
    fromDigits.set(part.key, part);
  }
  const positions: Record<string, number> = {};
  for (const part of to.parts) {
    if (part.type !== "digit") continue;
    const fromPart = fromDigits.get(part.key);
    // A digit whose strip changes length has no shared position to roll from.
    if (!fromPart || fromPart.base !== part.base) {
      positions[part.key] = part.digit;
      continue;
    }
    const steps = getSteps(fromPart.digit, part.digit, part.base, trend);
    positions[part.key] = fromPart.digit + steps;
  }
  return positions;
}
