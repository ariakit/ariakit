/** The range of a slider, with the names of the native range input. */
export interface SliderLimits {
  min: number;
  max: number;
  /** The distance between two values. `any` takes every value. */
  step: number | "any";
}

/** Formats a value of a slider, such as with a unit. */
export type SliderFormat =
  | Intl.NumberFormatOptions
  | ((value: number) => string);

/** A mark of a slider scale. */
export interface SliderMarkValue {
  value: number;
  /** The place of the mark, from `0` at the minimum to `1` at the maximum. */
  ratio: number;
  size: "small" | "medium" | "large";
}

/** Returns the number of decimals of a number, such as `2` for `0.25`. */
function getDecimals(value: number) {
  const [digits = "", exponent = "0"] = `${value}`.split("e");
  const decimals = digits.split(".")[1]?.length ?? 0;
  return Math.max(0, decimals - Number(exponent));
}

/** Returns a number as a whole count of units, such as `25` for `0.25`. */
function toUnits(value: number, decimals: number) {
  const [digits = "", exponent = "0"] = `${value}`.split("e");
  const [integer = "", fraction = ""] = digits.split(".");
  const zeros = decimals + Number(exponent) - fraction.length;
  return BigInt(integer + fraction + "0".repeat(zeros));
}

/** Returns the number of a count of units, such as `0.25` for `25`. */
function fromUnits(units: bigint, decimals: number) {
  // Browsers also write 15 digits, which hides the error of a step without
  // exact decimals, such as `1 / 3`.
  return Number(Number(`${units}e-${decimals}`).toPrecision(15));
}

/** Hides the small errors of float division, as in `0.3 / 0.1`. */
function roundError(value: number) {
  return Number(value.toFixed(9));
}

/**
 * Removes the error of a calculated limit, such as `0.1 + 0.2`. With such a
 * limit, the last step can be out of reach, and browsers can report a value on
 * a step as invalid and stop the submit.
 */
function removeFloatError(value: number, otherLimit = 0) {
  if (Number.isInteger(value)) return value;
  // A limit that should be `0`, such as `0.3 - 0.1 * 3`, has no other digits
  // than its error, so only the other limit shows that it is one.
  if (Math.abs(value) < Math.abs(otherLimit) * 1e-12) return 0;
  // A difference has a larger error than a sum. The one of `5.1 - 5` is in the
  // 15th digit.
  const rounded = Number(value.toPrecision(13));
  // A number without a last decimal, such as `1 / 3`, keeps all its digits.
  return rounded === Number(value.toPrecision(10)) ? rounded : value;
}

function toNumber(value: number | string | undefined, defaultValue: number) {
  if (value == null) return defaultValue;
  if (value === "") return defaultValue;
  const number = Number(value);
  return Number.isFinite(number) ? number : defaultValue;
}

/**
 * Turns native range props into numbers, with the defaults of a native range
 * input for the ones that are missing or not valid.
 */
export function getSliderLimits(props: {
  min?: number | string;
  max?: number | string;
  step?: number | string;
}): SliderLimits {
  const minNumber = toNumber(props.min, 0);
  const maxNumber = toNumber(props.max, 100);
  const min = removeFloatError(minNumber, maxNumber);
  const max = removeFloatError(maxNumber, minNumber);
  if (props.step === "any") return { min, max, step: "any" };
  const step = removeFloatError(toNumber(props.step, 1));
  return { min, max, step: step > 0 ? step : 1 };
}

/** Returns the position of a value from `0` to `1`. */
export function getSliderRatio(value: number, { min, max }: SliderLimits) {
  if (!(max > min)) return 0;
  const ratio = (value - min) / (max - min);
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(1, Math.max(0, ratio));
}

/**
 * Returns the value that a native range input keeps for a number: the nearest
 * step in the range, and the higher one of two steps that are equally near.
 * Browsers count the steps in decimals. The small errors of JavaScript numbers
 * would give another last step for some limits.
 */
export function getNearestSliderValue(
  value: number,
  { min, max, step }: SliderLimits,
) {
  if (!(max > min)) return min;
  // A native input without a valid number starts in the middle.
  const number = Number.isNaN(value) ? (min + max) / 2 : value;
  const inRange = Math.min(max, Math.max(min, number));
  if (step === "any") return inRange;
  const decimals = Math.max(...[inRange, min, max, step].map(getDecimals));
  const minUnits = toUnits(min, decimals);
  const stepUnits = toUnits(step, decimals);
  const distance = toUnits(inRange, decimals) - minUnits;
  const lastStep = (toUnits(max, decimals) - minUnits) / stepUnits;
  // A division of whole counts rounds down, so half a step makes it round.
  const nearestStep =
    (distance + distance + stepUnits) / (stepUnits + stepUnits);
  const steps = nearestStep > lastStep ? lastStep : nearestStep;
  // `fromUnits` keeps 15 digits. A minimum such as `1 / 3` would then be below
  // the limit, which Firefox reports as invalid.
  if (!steps) return min;
  return fromUnits(minUnits + steps * stepUnits, decimals);
}

/** Returns a point in the range, such as `0.5` for the middle. */
export function getSliderValueAt(ratio: number, limits: SliderLimits) {
  const { min, max } = limits;
  return getNearestSliderValue(min + ratio * (max - min), limits);
}

/**
 * Returns the distance of a large step: a tenth of the range, as browsers use
 * for Page Up and Page Down, and at least one step.
 */
export function getSliderLargeStep({ min, max, step }: SliderLimits) {
  if (!(max > min)) return 0;
  const distance = (max - min) / 10;
  if (step === "any") return distance;
  return Math.max(1, Math.round(distance / step)) * step;
}

/**
 * Returns the format of values without one. By default, `Intl.NumberFormat`
 * shows three decimals, which would hide a step such as `0.0001`.
 */
export function getDefaultSliderFormat({
  min,
  max,
  step,
}: SliderLimits): Intl.NumberFormatOptions {
  // Without steps, the text shows a hundredth of the range.
  const smallestStep =
    step === "any" ? Number(((max - min) / 100).toPrecision(1)) : step;
  // Six digits tell two steps apart, also for a step such as `1 / 24`, which
  // has no last decimal. All values have the decimals of the minimum too.
  const decimals = [min, smallestStep].map((value) =>
    getDecimals(Number(value.toPrecision(6))),
  );
  // Older browsers throw above 20 decimals.
  return { maximumFractionDigits: Math.min(20, Math.max(3, ...decimals)) };
}

interface NumberRangeFormat {
  formatRange(start: number, end: number): string;
}

/** The types of a project with a target before ES2023 lack `formatRange`. */
function hasFormatRange(format: object): format is NumberRangeFormat {
  return "formatRange" in format;
}

/**
 * Writes one value, or two values as a range, such as `$120 – $480`. Two values
 * with the same text are written once.
 */
export function formatSliderValues(
  values: readonly number[],
  format?: SliderFormat,
  locales?: Intl.LocalesArgument,
) {
  const [start, end] = values;
  if (start == null) return "";
  const numberFormat =
    typeof format === "function"
      ? { format }
      : new Intl.NumberFormat(locales, format);
  const startText = numberFormat.format(start);
  if (end == null) return startText;
  const endText = numberFormat.format(end);
  // For two numbers with the same text, formatRange adds a sign for "about".
  if (startText === endText) return startText;
  if (hasFormatRange(numberFormat)) {
    return numberFormat.formatRange(start, end);
  }
  return `${startText} – ${endText}`;
}

/**
 * Returns the marks of a scale from the minimum to the maximum. The marks at
 * `majorStep` are large, and the ones in the middle between them are medium.
 */
export function getSliderMarks(
  limits: SliderLimits,
  step: number,
  majorStep?: number,
) {
  const { min, max } = limits;
  const marks: SliderMarkValue[] = [];
  if (!(max > min)) return marks;
  if (!(step > 0)) return marks;
  const isAt = (distance: number, interval?: number) => {
    if (!interval) return false;
    return Number.isInteger(roundError(distance / interval));
  };
  const decimals = Math.max(getDecimals(min), getDecimals(step));
  const minUnits = toUnits(min, decimals);
  const stepUnits = toUnits(step, decimals);
  const count = Math.floor(roundError((max - min) / step));
  for (let i = 0; i <= count; i++) {
    const value = fromUnits(minUnits + BigInt(i) * stepUnits, decimals);
    const distance = value - min;
    let size: SliderMarkValue["size"] = "small";
    if (isAt(distance, majorStep)) {
      size = "large";
    } else if (majorStep && isAt(distance, majorStep / 2)) {
      size = "medium";
    }
    marks.push({ value, ratio: getSliderRatio(value, limits), size });
  }
  return marks;
}
