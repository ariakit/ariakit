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
function fromUnits(units: bigint, decimals: number, isWhole: boolean) {
  const value = Number(`${units}e-${decimals}`);
  // Browsers keep all digits on a scale of whole numbers, such as times in
  // microseconds. On other scales, they write 15 digits, which hides the error
  // of a step without exact decimals, such as `1 / 3`.
  return isWhole ? value : Number(value.toPrecision(15));
}

/** Hides the small errors of float division, as in `0.3 / 0.1`. */
function roundError(value: number) {
  return Number(value.toFixed(9));
}

function toNumber(value: number | string | undefined, defaultValue: number) {
  if (value == null) return defaultValue;
  if (value === "") return defaultValue;
  const number = Number(value);
  if (!Number.isFinite(number)) return defaultValue;
  // Adding `0` turns `-0`, such as `Math.round(-0.4)`, into `0`. The text would
  // otherwise show "-0".
  return number + 0;
}

/**
 * Turns native range props into numbers, with the defaults of a native range
 * input for the ones that are missing or not valid. A calculated limit keeps
 * its error, as in a native input: `19.99 * 100` is a little less than `1999`,
 * so the last step is `1998`. Round such a limit in the app.
 */
export function getSliderLimits(props: {
  min?: number | string;
  max?: number | string;
  step?: number | string;
}): SliderLimits {
  const min = toNumber(props.min, 0);
  const max = toNumber(props.max, 100);
  if (props.step === "any") return { min, max, step: "any" };
  const step = toNumber(props.step, 1);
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
  // `fromUnits` cuts the digits of a minimum such as `1 / 3`. It would then be
  // below the limit, which Firefox reports as invalid.
  if (!steps) return min;
  const isWhole = Number.isInteger(min) && Number.isInteger(step);
  return fromUnits(minUnits + steps * stepUnits, decimals, isWhole);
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

/** Returns the number of steps in a range, and the units to count them in. */
function getScale({ min, max }: SliderLimits, step: number) {
  // Whole units keep the range exact. `max - min` has an error on a scale with
  // a large minimum, such as a time in seconds.
  const decimals = Math.max(...[min, max, step].map(getDecimals));
  const minUnits = toUnits(min, decimals);
  const stepUnits = toUnits(step, decimals);
  const rangeUnits = toUnits(max, decimals) - minUnits;
  const isWhole = Number.isInteger(min) && Number.isInteger(step);
  const range = fromUnits(rangeUnits, decimals, isWhole);
  const count = Math.floor(roundError(range / step));
  return { count, decimals, minUnits, stepUnits, isWhole };
}

/**
 * Returns the number of steps from the minimum to the maximum. It is `0` for a
 * slider that takes every value.
 */
export function getSliderStepCount(limits: SliderLimits) {
  if (limits.step === "any") return 0;
  if (!(limits.max > limits.min)) return 0;
  return getScale(limits, limits.step).count;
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
  const { count, decimals, minUnits, stepUnits, isWhole } = getScale(
    limits,
    step,
  );
  for (let i = 0; i <= count; i++) {
    const value = fromUnits(
      minUnits + BigInt(i) * stepUnits,
      decimals,
      isWhole,
    );
    const distance = i * step;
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
