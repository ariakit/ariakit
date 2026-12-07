import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { useEffect, useState } from "react";
import {
  rollingNumber,
  rollingNumberDigit,
  rollingNumberLayers,
  rollingNumberPart,
  rollingNumberRun,
  rollingNumberSymbol,
  rollingNumberText,
  rollingNumberTextBox,
  rollingNumberVisual,
} from "../styles/rolling-number.ts";
import type {
  RollingNumberDigitPart,
  RollingNumberDigits,
  RollingNumberPart,
  RollingNumberParts,
  RollingNumberValue,
  RollingNumberZone,
} from "../utils/rolling-number.ts";
import {
  getRollingNumberParts,
  getRollingPositions,
} from "../utils/rolling-number.ts";

// The defaults of rolling-number.css.
const DEFAULT_DURATION = 600;
const DEFAULT_STAGGER = 0;
// The strip has seven copies of its glyphs, and a roll ends on the middle one,
// so it has three copies of room at each side.
const COPIES_AT_EACH_SIDE = 3;
// Large translations lose precision on the compositor, so a digit that rolls
// this far in one direction starts again near zero.
const MAX_POSITION = 1000;
const ZONES: RollingNumberZone[] = ["start", "run", "end"];

interface Roll {
  from: number;
  to: number;
  start: number;
  duration: number;
}

interface RollingDigitState {
  /** The roll position, which has no limit. */
  position: number;
  /** Changes when the digit window must show its digit without a roll. */
  mount: number;
  /** The last roll, which may still move the strip. */
  roll?: Roll;
}

interface RollingPartState {
  part: RollingNumberPart;
  /** Whether the part showed after the first render. */
  entering: boolean;
  /** When the part started to leave. */
  leftAt?: number;
  digit?: RollingDigitState;
}

interface RollingState {
  formatted: RollingNumberParts;
  /** The parts in order, with the parts that are leaving. */
  parts: RollingPartState[];
}

interface RollingTiming {
  duration: number;
  stagger: number;
  /**
   * Whether the easing is always at or ahead of linear progress, as the
   * default, `overshoot`, and `linear` easings are.
   */
  aheadOfLinear: boolean;
}

interface GetNextStateParams {
  state: RollingState;
  formatted: RollingNumberParts;
  trend?: number;
  timing: RollingTiming;
  time: number;
  /** Whether the page is hidden, so its styles don't update. */
  hidden: boolean;
}

/**
 * Returns a time in milliseconds, or `fallback` when it is not a plain time.
 */
function getMilliseconds(value: number | string | undefined, fallback: number) {
  if (typeof value === "number") return value;
  if (value == null) return fallback;
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value.trim());
  if (!match) return fallback;
  const amount = Number(match[1]);
  return match[2] === "s" ? amount * 1000 : amount;
}

/** Whether an easing is always at or ahead of linear progress. */
function isAheadOfLinear(easing?: string) {
  if (easing == null) return true;
  if (easing === "ease") return true;
  if (easing === "overshoot") return true;
  return easing === "linear";
}

/** Returns what must change on the page when it changes. */
function getSignature(formatted: RollingNumberParts) {
  return formatted.parts
    .map((part) => {
      if (part.type === "digit") return `${part.key}:${part.text}/${part.base}`;
      return `${part.key}:${part.text}`;
    })
    .join(" ");
}

function getInitialState(formatted: RollingNumberParts): RollingState {
  return {
    formatted,
    parts: formatted.parts.map((part) => ({
      part,
      entering: false,
      digit:
        part.type === "digit" ? { position: part.digit, mount: 0 } : undefined,
    })),
  };
}

/**
 * Merges the keys of a zone with the keys that leave it, so a leaving part
 * stays where it was.
 */
function mergeKeys(
  previous: string[],
  next: string[],
  isLeaving: (key: string) => boolean,
) {
  const merged: string[] = [];
  let index = 0;
  const pushLeaving = (key?: string) => {
    if (key == null) return;
    if (!isLeaving(key)) return;
    merged.push(key);
  };
  for (const key of next) {
    const previousIndex = previous.indexOf(key);
    if (previousIndex >= 0) {
      while (index < previousIndex) {
        pushLeaving(previous[index]);
        index += 1;
      }
      index = Math.max(index, previousIndex + 1);
    }
    merged.push(key);
  }
  while (index < previous.length) {
    pushLeaving(previous[index]);
    index += 1;
  }
  return merged;
}

/**
 * Returns where a roll has moved the strip at a time. The estimate is never
 * ahead of the strip: it takes linear progress for an easing that is at or
 * ahead of it, and no progress until the end for other easings.
 */
function getRollPosition(roll: Roll, time: number, aheadOfLinear: boolean) {
  const elapsed = time - roll.start;
  if (elapsed >= roll.duration) return roll.to;
  if (!aheadOfLinear) return roll.from;
  const progress = Math.max(elapsed, 0) / roll.duration;
  return roll.from + (roll.to - roll.from) * progress;
}

interface GetNextDigitParams {
  digit: RollingDigitState;
  part: RollingNumberDigitPart;
  steps: number;
  time: number;
  duration: number;
  aheadOfLinear: boolean;
  hidden: boolean;
}

/**
 * Returns the state of a digit after a change. A new roll starts where the
 * strip is, which can be far from the new position after fast changes. The
 * window shows a line of the strip only while the strip is within three copies
 * of the copy of the new position, so the digit shows at once past that. A
 * hidden page doesn't update its styles, so its rolls would only start when it
 * shows again, from where the strips were. Its digits show at once instead.
 */
function getNextDigit({
  digit,
  part,
  steps,
  time,
  duration,
  aheadOfLinear,
  hidden,
}: GetNextDigitParams): RollingDigitState {
  if (!steps) return digit;
  const position = digit.position + steps;
  const from = digit.roll
    ? getRollPosition(digit.roll, time, aheadOfLinear)
    : digit.position;
  const copyStart = Math.floor(position / part.base) * part.base;
  const room = COPIES_AT_EACH_SIDE * part.base;
  const fits =
    from >= copyStart - room && from <= copyStart + room + part.base - 1;
  if (hidden || !fits || Math.abs(position) > MAX_POSITION) {
    return { position: part.digit, mount: digit.mount + 1 };
  }
  const roll = { from, to: position, start: time, duration };
  return { position, mount: digit.mount, roll };
}

function getNextState({
  state,
  formatted,
  trend,
  timing,
  time,
  hidden,
}: GetNextStateParams): RollingState {
  // The parts on the page, with the parts that are leaving, so a part that
  // comes back rolls from the digit that it shows.
  const shown = {
    ...state.formatted,
    parts: state.parts.map((partState) => partState.part),
  };
  const positions = getRollingPositions(shown, formatted, { trend });
  const previousByKey = new Map<string, RollingPartState>();
  for (const partState of state.parts) {
    previousByKey.set(partState.part.key, partState);
  }
  const nextKeys = new Set(formatted.parts.map((part) => part.key));
  const isLeaving = (key: string) => !nextKeys.has(key);
  const keysByZone = new Map<RollingNumberZone, string[]>();
  for (const zone of ZONES) {
    const previousKeys = state.parts
      .filter((partState) => partState.part.zone === zone)
      .map((partState) => partState.part.key);
    const keys = formatted.parts
      .filter((part) => part.zone === zone)
      .map((part) => part.key);
    keysByZone.set(zone, mergeKeys(previousKeys, keys, isLeaving));
  }
  const runKeys = keysByZone.get("run") ?? [];
  const nextByKey = new Map<string, RollingPartState>();
  for (const part of formatted.parts) {
    const previous = previousByKey.get(part.key);
    const entering = previous?.entering ?? true;
    if (part.type !== "digit") {
      nextByKey.set(part.key, { part, entering });
      continue;
    }
    const position = positions[part.key] ?? part.digit;
    const previousPart = previous?.part;
    const previousDigit = previous?.digit;
    if (previousPart?.type !== "digit" || !previousDigit) {
      nextByKey.set(part.key, {
        part,
        entering,
        digit: { position, mount: 0 },
      });
      continue;
    }
    if (previousPart.base !== part.base) {
      // A strip of another length starts again at the digit.
      const mount = previousDigit.mount + 1;
      nextByKey.set(part.key, { part, entering, digit: { position, mount } });
      continue;
    }
    // Each digit rolls a stagger step longer than the part before it.
    const index = Math.max(runKeys.indexOf(part.key), 0);
    const digit = getNextDigit({
      digit: previousDigit,
      part,
      steps: position - previousPart.digit,
      time,
      duration: timing.duration + index * timing.stagger,
      aheadOfLinear: timing.aheadOfLinear,
      hidden,
    });
    nextByKey.set(part.key, { part, entering, digit });
  }
  const parts: RollingPartState[] = [];
  for (const zone of ZONES) {
    for (const key of keysByZone.get(zone) ?? []) {
      const partState = nextByKey.get(key);
      if (partState) {
        parts.push(partState);
        continue;
      }
      const leaving = previousByKey.get(key);
      if (!leaving) continue;
      parts.push({ ...leaving, leftAt: leaving.leftAt ?? time });
    }
  }
  return { formatted, parts };
}

/** Removes the parts that started to leave at `time` or before. */
function removeLeftParts(state: RollingState, time: number): RollingState {
  const parts = state.parts.filter((partState) => {
    if (partState.leftAt == null) return true;
    return partState.leftAt > time;
  });
  if (parts.length === state.parts.length) return state;
  return { ...state, parts };
}

function renderPart(partState: RollingPartState) {
  const { part, digit } = partState;
  const isDigit = part.type === "digit";
  // The default strip has the digits 0 to 9 in latn.
  const hasDefaultStrip = isDigit && part.base === 10 && part.glyphs[0] === "0";
  return (
    <span
      key={part.key}
      {...rollingNumberPart.jsx({
        $entering: partState.entering,
        $leaving: partState.leftAt != null,
      })}
    >
      {isDigit && digit ? (
        <span
          // A new key shows the digit without a roll.
          key={digit.mount}
          {...rollingNumberDigit.jsx({
            $position: digit.position,
            $digits: hasDefaultStrip ? undefined : part.glyphs,
          })}
        />
      ) : (
        <span {...rollingNumberSymbol.jsx({ $text: part.text })} />
      )}
    </span>
  );
}

export interface RollingNumberProps
  extends
    Omit<ak.RoleProps<"span">, "children">,
    VariantProps<typeof rollingNumber> {
  /**
   * The number. A decimal string keeps its precision, as in
   * `Intl.NumberFormat`.
   */
  value: RollingNumberValue;
  /**
   * `Intl.NumberFormat` options, such as
   * `{ style: "currency", currency: "USD" }`.
   */
  format?: Intl.NumberFormatOptions;
  /**
   * The locales of the formatter. Set them when the server renders the page, so
   * the server and the browser format the same text.
   */
  locales?: Intl.LocalesArgument;
  /**
   * The direction of the roll. By default, digits roll up when the absolute
   * value grows and down when it shrinks. Set `1` or `-1` to roll one way, such
   * as `-1` for a countdown, or pass a function that returns the trend of a
   * change: positive for up, negative for down, and `0` for the shorter way
   * around. The function gets the values as numbers, so values beyond `Number`
   * precision can compare as equal. For those, compare the values yourself and
   * pass `1` or `-1`.
   */
  trend?: 1 | -1 | ((previous: number, next: number) => number);
  /**
   * The largest digit for each place value, where `0` is the ones place and
   * `-1` the first digit after the decimal separator. Use `{ 1: { max: 5 } }`
   * for the tens of seconds in a clock, so `00` rolls down to `59` in one step.
   */
  digits?: RollingNumberDigits;
}

/**
 * Renders a number whose digits roll when the value changes, like the reels of
 * a slot machine. `9` rolls to `0` in one step, and a new value in the middle
 * of a roll continues from where the digits are. Digits that show or leave grow
 * and shrink. The first render shows the value at rest, so the server HTML has
 * no motion. With reduced motion, the digits change at once.
 *
 * Screen readers read the number as one piece of text, and people can select,
 * copy, and find it. The number takes the direction of its own text, like a
 * `bdi` element. A change is not announced. Put the number in an element with
 * `role="status"` when a change is a status message.
 *
 * Pass `$duration` and `$stagger` as numbers or as times in `ms` or `s`, so the
 * component knows how long a roll takes. When changes come faster than the
 * digits can roll, a digit that falls too far behind shows its digit at once.
 * On a hidden page, the digits change at once. Gradient text with
 * `background-clip: text` doesn't paint the digits correctly in Chromium and
 * Safari.
 * @example
 * <RollingNumber value={likes} />
 * @example
 * <RollingNumber
 *   value={total}
 *   format={{ style: "currency", currency: "USD" }}
 *   locales="en-US"
 * />
 */
export function RollingNumber({
  value,
  format,
  locales,
  trend,
  digits,
  ...props
}: RollingNumberProps) {
  const [variantProps, rest] = splitProps(props, rollingNumber);
  const formatted = getRollingNumberParts(value, { format, locales, digits });
  const signature = getSignature(formatted);
  const [state, setState] = useState(() => ({
    signature,
    rolling: getInitialState(formatted),
  }));
  const timing = {
    duration: getMilliseconds(variantProps.$duration, DEFAULT_DURATION),
    stagger: getMilliseconds(variantProps.$stagger, DEFAULT_STAGGER),
    aheadOfLinear: isAheadOfLinear(variantProps.$easing),
  };

  // A new value updates the state during render, so the first paint of the new
  // value already rolls.
  let current = state;
  if (state.signature !== signature) {
    const previous = state.rolling.formatted.value;
    const nextTrend =
      typeof trend === "function"
        ? trend(Number(previous), Number(value))
        : trend;
    // oxlint-disable-next-line react/purity -- The time of a change is kept in state, so a later render does not read it again.
    const time = performance.now();
    current = {
      signature,
      rolling: getNextState({
        state: state.rolling,
        formatted,
        trend: nextTrend,
        timing,
        time,
        // The page of a frame is hidden when its top-level page is.
        hidden: document.visibilityState === "hidden",
      }),
    };
    setState(current);
  }

  // Leaving parts stay until they have shrunk to no width.
  const leaveDuration = timing.duration + 50;
  const { parts } = current.rolling;
  useEffect(() => {
    let firstLeftAt = Infinity;
    for (const partState of parts) {
      if (partState.leftAt == null) continue;
      firstLeftAt = Math.min(firstLeftAt, partState.leftAt);
    }
    if (firstLeftAt === Infinity) return;
    const delay = firstLeftAt + leaveDuration - performance.now();
    // The parts to remove are known now, as a timer can fire a little early.
    const timeout = setTimeout(
      () => {
        setState((previous) => {
          const rolling = removeLeftParts(previous.rolling, firstLeftAt);
          if (rolling === previous.rolling) return previous;
          return { ...previous, rolling };
        });
      },
      Math.max(delay, 0),
    );
    return () => clearTimeout(timeout);
  }, [parts, leaveDuration]);

  const renderZone = (zone: RollingNumberZone) => {
    return parts
      .filter((partState) => partState.part.zone === zone)
      .map(renderPart);
  };

  return (
    <ak.Role.span
      // The number takes the direction of its text, like a bdi element, so the
      // parts of the visual layer go in the same order as the text.
      dir="auto"
      // Page translators would replace the text that React updates.
      translate="no"
      {...rollingNumber.jsx(variantProps)}
      {...rest}
    >
      <span {...rollingNumberLayers.jsx()}>
        <span {...rollingNumberTextBox.jsx()}>
          <span {...rollingNumberText.jsx()}>
            {current.rolling.formatted.text}
          </span>
        </span>
        <span aria-hidden {...rollingNumberVisual.jsx()}>
          {renderZone("start")}
          <span {...rollingNumberRun.jsx()}>{renderZone("run")}</span>
          {renderZone("end")}
        </span>
      </span>
    </ak.Role.span>
  );
}
