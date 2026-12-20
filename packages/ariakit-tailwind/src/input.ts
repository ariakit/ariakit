import type { AtRule, Value, VarProperty, WithContextParams } from "./lib.ts";
import {
  at,
  base,
  createContext,
  createNamespace,
  createVar,
  createVariant,
  fn,
  rule,
  set,
} from "./lib.ts";

// OKLCH channels used by CSS relative-color expressions.
const l = "l";
const c = "c";
const h = "h";
const alpha = "alpha";
// Linear sRGB channels used by the edge contrast floor.
const r = "r";
const g = "g";
const b = "b";

const CHROMA_MAX_SRGB = 0.32;
const CHROMA_MAX_P3 = 0.368;
const CHROMA_MAX_REC2020 = 0.467;
const CHROMA_MAX = CHROMA_MAX_P3;

const DARK_THRESHOLD_L = 0.645;
// Below this OKLCH lightness, additive deltas become hard to see on real
// displays (gamma compression and ambient-light black floor squash near-black
// differences). Layer math floors `l` to this value so descendants of very dark
// parents remain visible without altering the parent's rendered color.
const LAYER_L_FLOOR = 0.13;
const CONTRAST_HIGH = 100;
const AUTO_CHROMA_COEFFICIENT = roundToDecimals(
  CHROMA_MAX / (DARK_THRESHOLD_L * (1 - DARK_THRESHOLD_L)),
  9,
);

const LA_BASE = 0.55;
const LB_BASE = 0.725;
const L_SPREAD_RATIO = 0.15;
const FORBIDDEN_RANGE_LA_MIN = 0.2;
const FORBIDDEN_RANGE_LB_MAX = 0.9;

const DARK_HIGH_MAX_L = roundToDecimals(LA_BASE / 2, 4);
const LIGHT_LOW_MAX_L = roundToDecimals((LB_BASE + 0.99) / 2, 4);
// The band variants match these levels. The band formula relies on their even
// spacing.
const BAND_LEVEL_STEP = 0.25;
const BAND_LEVEL_DARK_HIGH = 0;
const BAND_LEVEL_DARK_LOW = BAND_LEVEL_DARK_HIGH + BAND_LEVEL_STEP;
const BAND_LEVEL_LIGHT_LOW = BAND_LEVEL_DARK_HIGH + 3 * BAND_LEVEL_STEP;
const BAND_LEVEL_LIGHT_HIGH = BAND_LEVEL_DARK_HIGH + 4 * BAND_LEVEL_STEP;

const LCH_LIGHTNESS_MAX = 100;
const LCH_DARK_THRESHOLD_L = 56.27;
const LCH_QUANTIZED_LIGHTNESS_STEPS = 32;
const LCH_QUANTIZED_LIGHTNESS_INTERVAL =
  LCH_LIGHTNESS_MAX / LCH_QUANTIZED_LIGHTNESS_STEPS;
const LCH_WCAG_CONTRAST_RATIO = 5.263;
const LCH_TEXT_CHROMA_CAP = 240;
const LCH_TEXT_CHROMA_CAP_MID = 0;
const LCH_TEXT_CHROMA_CAP_NEAR_MID = 20;
const LCH_TEXT_CHROMA_CAP_LOW = 40;
const LCH_TEXT_CHROMA_CAP_HIGH = 80;
const LCH_TEXT_CHROMA_CAP_DARK_MID_MIN = 43.75;
const LCH_TEXT_CHROMA_CAP_DARK_NEAR_MID_MIN = 37.5;
const LCH_TEXT_CHROMA_CAP_DARK_LOW_MIN = 25;
const LCH_TEXT_CHROMA_CAP_LIGHT_MID_MAX = 56.25;
const LCH_TEXT_CHROMA_CAP_LIGHT_NEAR_MID_MAX = 62.5;
const LCH_TEXT_CHROMA_CAP_LIGHT_LOW_MAX = 75;
const LCH_LAYER_LIGHT_CHROMA_DAMPING = 0.18;
const LCH_LAYER_LIGHT_CHROMA_DAMPING_START_L = 50;
const LCH_LAYER_LIGHT_CHROMA_DAMPING_RANGE = 50;
const LCH_LAYER_DARK_CHROMA_BOOST = 0.11;
const LCH_LAYER_DARK_CHROMA_BOOST_MAX_L = 20;
// Moves the parent lightness below and the chroma cap above every accessible
// lightness, so the three values of a text step keep this order.
const TEXT_STEP_VALUES_OFFSET = 1000;

const OUTLINE_MIN_PUSH = 0.5;
const INK_DARK_MID_ALPHA_BOOST_START_L = 0.25;
const INK_DARK_MID_ALPHA_BOOST = 0.08;
const TEXT_CONTRAST_CYAN_CHROMA_START = 0.29;
const TEXT_CONTRAST_CYAN_BIAS = 0.2;
const TEXT_CONTRAST_CHROMA_HUE_MIN = 150;
const TEXT_CONTRAST_CHROMA_HUE_MAX = 220;
const TEXT_CONTRAST_CYAN_LIGHTNESS_START = 0.45;

// WCAG 1.4.11 asks for 3:1 against the adjacent color. `contrast-more` raises a
// contrast floor by up to half, so the edge floor reaches 4.5:1.
const EDGE_CONTRAST_RATIO = 3;
const CONTRAST_FLOOR_PREFERENCE_SCALE = 0.5;
// `ak-layer-contrast-30` keeps 3:1 against the parent layer, and each further
// 30 multiplies the ratio by 3. This roughly follows the OKLCH lightness shift
// of the same amount, so lower amounts stay a decorative separation.
// https://github.com/ariakit/ariakit/issues/8080
const LAYER_CONTRAST_RATIO_BASE = 3;
const LAYER_CONTRAST_RATIO_STEP = 0.3;
const LAYER_CONTRAST_DEFAULT_AMOUNT = 0.3;
// A floored layer that passes keeps its lightness at a forbidden boundary, but
// the floor stages add float noise, and Firefox rounds the packed alpha. Only a
// lightness this far inside the forbidden interval moves away from the parent.
const LAYER_CONTRAST_FORBIDDEN_MARGIN = 0.005;
// A floor carries the parent luminance in a color alpha, which Firefox rounds
// to 8 bits at each stage. The margin keeps Chrome and Safari at or over the
// ratio, and most Firefox cases too, but on a few layers the rounding adds up
// and Firefox lands slightly under the ratio. The readme documents this.
const CONTRAST_FLOOR_MARGIN = 1.025;
// A white edge floor stands in a gray for a fill that isn't gray. That gray
// keeps this encoded margin under the mean of the fill channels, so the Firefox
// rounding above doesn't take the edge under the ratio.
const WHITE_EDGE_BACKDROP_MARGIN = 0.02;
// Luminance plus the WCAG flare term spans 0.05..1.05, a factor of 21. Its log
// fills the alpha range evenly in contrast terms. The production CSS build
// keeps six significant digits, so round here to avoid dev/prod drift.
const CONTRAST_FLOOR_LOG_RANGE = roundToDecimals(Math.log(21), 5);
// The exponents that turn luminance into LCH lightness and into an encoded sRGB
// channel, rounded the same way.
const CONTRAST_FLOOR_CUBE_ROOT = roundToDecimals(1 / 3, 6);
const CONTRAST_FLOOR_SRGB_EXPONENT = roundToDecimals(1 / 2.4, 6);
// The colored stage alpha for a color that passes. A pack alpha is 0.5 or more,
// so the LCH step tells them apart halfway.
const CONTRAST_FLOOR_PASSING_ALPHA = 0.25;
const CONTRAST_FLOOR_PASSING_THRESHOLD =
  (0.5 + CONTRAST_FLOOR_PASSING_ALPHA) / 2;

const CONTRAST_SCALE = 0.3334;
const DISABLED_CONTRAST_SCALE = 0.25;
const DISABLED_TEXT_CONTRAST_SCALE = 0.8;
// Text gets a doubled contrast lift because the ancestor layer also shifts with
// `--contrast`; the extra push compensates for the parent's movement so the
// text actually changes lightness/alpha visibly rather than tracking the
// background.
const TEXT_CONTRAST_SCALE = CONTRAST_SCALE * 2;
const TEXT_CONTRAST_L = fn.inflate(fn.sub(DARK_THRESHOLD_L, l));

/**
 * Returns the largest distance from a color to the cyan range, which is
 * positive only outside the range. Each bound is the first value inside the
 * range at 6 significant digits, the precision of the channels that Chrome and
 * Firefox read here. Safari reads finer channels, so within 0.001 of a hue
 * bound it can put a color on the other side.
 */
function getOutsideCyanDistance() {
  // The cyan bias lowers the dark threshold below the start of the range, so a
  // layer in the range always gets black text, whatever its lightness.
  if (
    DARK_THRESHOLD_L - TEXT_CONTRAST_CYAN_BIAS >=
    TEXT_CONTRAST_CYAN_LIGHTNESS_START
  ) {
    throw new Error("The cyan bias doesn't cover the whole cyan range.");
  }
  return fn.max(
    fn.sub(roundToDecimals(TEXT_CONTRAST_CYAN_CHROMA_START + 1e-6, 6), c),
    fn.sub(roundToDecimals(TEXT_CONTRAST_CHROMA_HUE_MIN + 0.001, 3), h),
    fn.sub(h, roundToDecimals(TEXT_CONTRAST_CHROMA_HUE_MAX - 0.001, 3)),
    fn.sub(roundToDecimals(TEXT_CONTRAST_CYAN_LIGHTNESS_START + 1e-6, 6), l),
  );
}

// Positive, which gives white text, only below the dark threshold and outside
// the cyan range. Taking the smaller distance costs fewer operations than a
// mask for the range, and each operation adds to the style cost of every layer.
const TEXT_FOREGROUND_CONTRAST_L = fn.inflate(
  fn.min(fn.sub(DARK_THRESHOLD_L, l), getOutsideCyanDistance()),
);
const DARK_L = fn.clamp01(TEXT_CONTRAST_L);
const LIGHT_L = fn.clamp01(fn.invert(TEXT_CONTRAST_L));

const LA_SPREAD = L_SPREAD_RATIO * LA_BASE;
const LB_SPREAD = L_SPREAD_RATIO * (1 - LB_BASE);
// Calibrate contrast so `contrastT=1` reaches the configured hard bounds.
const LA_SPREAD_CONTRAST_SCALE = roundToDecimals(
  (LA_BASE - FORBIDDEN_RANGE_LA_MIN) / LA_SPREAD,
  4,
);
const LB_SPREAD_CONTRAST_SCALE = roundToDecimals(
  (FORBIDDEN_RANGE_LB_MAX - LB_BASE) / LB_SPREAD,
  4,
);
const LA_CONTRAST_SPREAD = roundToDecimals(
  LA_SPREAD * LA_SPREAD_CONTRAST_SCALE,
  4,
);
const LB_CONTRAST_SPREAD = roundToDecimals(
  LB_SPREAD * LB_SPREAD_CONTRAST_SCALE,
  4,
);
// Build-time CSS transforms round these coefficients, so keep them explicit in
// source to avoid dev/prod drift around forbidden-range branch points.
const LA_CHROMA_SPREAD = roundToDecimals(LA_SPREAD / CHROMA_MAX, 6);
const LB_CHROMA_SPREAD = roundToDecimals(LB_SPREAD / CHROMA_MAX, 6);

const CHROMA_TOKEN_OPTIONS = { max: 40 };
const HUE_TOKEN_OPTIONS = { max: 360, step: 15 };
const QUANTIZED_LIGHTNESS_STEPS = 8;
const QUANTIZED_LIGHTNESS_INTERVAL = 1 / QUANTIZED_LIGHTNESS_STEPS;

const utilities = new Set<ReturnType<typeof ak.utility>>();

// `layer-`/`state-` names that must not set the layer-modified flag.
// `layer-transparent` reads the flag instead of setting it, so stamping it
// would make it paint unconditionally. The longhands below are inert until a
// second utility on the same element reads what they write: the mix values only
// reach the `layer-mix` and `layer-mix-*` bodies, and the contrast amount is
// multiplied out unless `layer-contrast` sets a direction.
// https://github.com/ariakit/ariakit/issues/7392
const UNMODIFIED_LAYER_UTILITIES = new Set([
  "layer-transparent",
  "layer-mix-color-*",
  "layer-mix-amount-*",
  "layer-mix-method-*",
  "layer-contrast-*",
]);

// `edge-` names that keep the default edge, which reads the edge alpha and
// push. `edge-contrast` sets a floor that replaces the edge anyway. `edge-*`
// sets the full edge itself, only for the values that change more than the
// alpha.
const DEFAULT_EDGE_UTILITIES = new Set([
  "edge-*",
  "edge-alpha-*",
  "edge-push-*",
  "edge-raw",
  "edge-contrast",
]);

// Layer utilities that adjust idle channels before mix/offset/fade. Only these
// (plus chroma/hue tokens of `layer-*`) emit the `layerIdleBase` stage, so
// other layers skip evaluating that relative color.
const IDLE_CHANNEL_UTILITIES = new Set([
  "layer-lighten-*",
  "layer-darken-*",
  "layer-cool-*",
  "layer-warm-*",
  "layer-saturate-*",
  "layer-desaturate-*",
  "layer-h-rotate-*",
  "layer-l-*",
  "layer-c-*",
  "layer-h-*",
]);

// Layer utilities that unconditionally run the idle offset/clamp stage.
// `layer-*`, `layer-offset-*`, `layer-max-*`, and `layer-min-*` emit it only
// for their numeric/lightness tokens.
const IDLE_OFFSET_UTILITIES = new Set([
  "layer-push-*",
  "layer-max-l-*",
  "layer-min-l-*",
]);

// State utilities that adjust state channels before safe lightness and offset.
const STATE_CHANNEL_UTILITIES = new Set([
  "state-lighten-*",
  "state-darken-*",
  "state-saturate-*",
  "state-desaturate-*",
  "state-h-rotate-*",
]);

// Outline utilities that adjust outline channels before directional push.
// `outline-*` emits the stage only for its chroma/hue tokens.
const OUTLINE_CHANNEL_UTILITIES = new Set([
  "outline-lighten-*",
  "outline-darken-*",
  "outline-cool-*",
  "outline-warm-*",
  "outline-saturate-*",
  "outline-desaturate-*",
  "outline-h-rotate-*",
  "outline-l-*",
  "outline-c-*",
  "outline-h-*",
]);

// Layer utilities that modify the source color, lightness bounds, or push
// before/during the idle offset stage, disabling the parent-relative offset
// fast path. `layer-*` (color/chroma/hue) and `layer-min-*`/`layer-max-*`
// (lightness) set the same flag gated by their tokens.
const OFFSET_CUSTOM_UTILITIES = new Set([
  ...IDLE_CHANNEL_UTILITIES,
  ...IDLE_OFFSET_UTILITIES,
  "layer-color-*",
  "layer-mix",
  "layer-mix-*",
  "outset",
]);

// Layer/state utilities that modify the color after the idle offset stage,
// meaning the final stage cannot skip getSafeLightness() on the fast offset
// path.
const AFTER_OFFSET_MOD_UTILITIES = new Set(["layer-fade-*", "layer-contrast"]);

/**
 * Registers an `ak` utility and stores it for the exported input list.
 */
function utility(...args: Parameters<typeof ak.utility>) {
  const [name, ...children] = args;
  // Any layer/state modifier preserves the existing global contrast bias. This
  // flag lets bare nested ak-layer elements skip reapplying that bias, and
  // ak-layer-transparent reads it to decide whether to paint at all.
  const modifiesLayer =
    (name.startsWith("layer-") || name.startsWith("state-")) &&
    !UNMODIFIED_LAYER_UTILITIES.has(name);
  const layerModifier = modifiesLayer ? [set(vars.layerModified, 1)] : [];
  // These utilities can give a layer another color than its parent layer, and
  // ak-outset gives it another parent color, so ak-layer computes its colors
  // instead of inheriting them. See layerComputeGate.
  const layerCompute =
    modifiesLayer || name === "outset" ? [set(vars.layerComputeFlag, "")] : [];
  // Every edge utility changes the edge on this element and resets the parent
  // contrast signature so nested bare layers recompute their own default edge
  // instead of inheriting this one. Non-default edge utilities also emit the
  // full edge formula so other layers only scan the compact default edge.
  const edgeCompute = name.startsWith("edge-")
    ? [set(vars.edgeComputeFlag, ""), set(vars.layerChildContrast, "none")]
    : [];
  const edgeModifier =
    name.startsWith("edge-") && !DEFAULT_EDGE_UTILITIES.has(name)
      ? [set(vars.edgeFull, edge)]
      : [];
  const idleChannelStage = IDLE_CHANNEL_UTILITIES.has(name)
    ? [
        set(vars.layerIdleBaseValue, layerIdleBase),
        set(vars.layerIdleBase, vars.layerIdleBaseValue),
      ]
    : [];
  const idleOffsetStage = IDLE_OFFSET_UTILITIES.has(name)
    ? [
        set(vars.layerOffsetFullMode, 0),
        set(vars.layerIdleClamp, layerIdleClamp),
      ]
    : [];
  const offsetCustomFlag = OFFSET_CUSTOM_UTILITIES.has(name)
    ? [set(vars.layerOffsetCustom, 1)]
    : [];
  const afterOffsetModFlag =
    name.startsWith("state-") || AFTER_OFFSET_MOD_UTILITIES.has(name)
      ? [set(vars.layerAfterOffsetMod, 1)]
      : [];
  const stateChannelStage = STATE_CHANNEL_UTILITIES.has(name)
    ? [
        set(vars.layerStateChannelsValue, layerStateChannelsColor),
        set(vars.layerStateChannels, vars.layerStateChannelsValue),
        set(vars.layerBaseValue, layerState),
        set(vars.layerBase, vars.layerBaseValue),
      ]
    : [];
  const outlineChannelStage = OUTLINE_CHANNEL_UTILITIES.has(name)
    ? [set(vars.outlineAdjusted, outlineColorAdjusted)]
    : [];
  const registeredUtility = ak.utility(
    name,
    ...children,
    ...layerModifier,
    ...layerCompute,
    ...edgeCompute,
    ...edgeModifier,
    ...idleChannelStage,
    ...idleOffsetStage,
    ...offsetCustomFlag,
    ...afterOffsetModFlag,
    ...stateChannelStage,
    ...outlineChannelStage,
  );
  utilities.add(registeredUtility);
  return registeredUtility;
}

interface NumbersOptions {
  min?: number;
  max?: number;
  step?: number;
}

/**
 * Builds quoted numeric tokens for `--value()` utility ranges.
 */
function getNumberTokens({
  min = 0,
  max = 100,
  step = 5,
}: NumbersOptions = {}) {
  return Array.from(
    { length: Math.floor((max - min) / step) + 1 },
    (_, index) => `"${min + index * step}"`,
  ).join(", ");
}

/**
 * Parses a numeric utility token such as `10` or `45`.
 */
function getNumericTokenValue(pattern: string, options?: NumbersOptions) {
  return fn.value("number", pattern, getNumberTokens(options));
}

/**
 * Parses a non-arbitrary numeric utility token such as `10` or `45`.
 */
function getBareNumericTokenValue(options?: NumbersOptions) {
  return fn.value("number", getNumberTokens(options));
}

/**
 * Parses a non-arbitrary numeric utility token as a 0..1 percentage.
 */
function getBarePercentTokenValue(options?: NumbersOptions) {
  return fn.div(getBareNumericTokenValue(options), 100);
}

/**
 * Returns declarations for utilities whose bare numeric tokens use a percent
 * scale while arbitrary values are raw.
 */
function getRawPercentDeclarations(
  target: VarProperty,
  options?: NumbersOptions,
  arbitraryPattern?: string,
) {
  return [
    set(target, getBarePercentTokenValue(options)),
    set(target, fn.value(arbitraryPattern ?? "[*]")),
  ];
}

/**
 * Returns declaration children with their values negated. Used to derive
 * inverse utilities from the positive definitions.
 */
function getNegatedDeclarations(utilityRule: ReturnType<typeof utility>) {
  const derivedProperties = new Set<string>([
    vars.layerModified.ident,
    vars.layerComputeFlag.ident,
    vars.edgeComputeFlag.ident,
    vars.layerChildContrast.ident,
    vars.edgeFull.ident,
    vars.layerIdleBaseValue.ident,
    vars.layerIdleBase.ident,
    vars.layerIdleOffsetValue.ident,
    vars.layerIdleOffset.ident,
    vars.layerIdleClamp.ident,
    vars.layerOffsetCustom.ident,
    vars.layerOffsetFullMode.ident,
    vars.layerAfterOffsetMod.ident,
    vars.layerStateChannelsValue.ident,
    vars.layerStateChannels.ident,
    vars.layerBaseValue.ident,
    vars.layerBase.ident,
    vars.outlineAdjusted.ident,
  ]);
  return utilityRule.children
    .filter((child) => child.type === "declaration")
    .filter((child) => !derivedProperties.has(child.property))
    .map((child) => {
      if (child.value == null) return;
      return set(child.property, fn.neg(child.value));
    })
    .filter((child) => child != null);
}

/**
 * Rounds a number to a specified number of decimal places.
 */
function roundToDecimals(value: number, decimals: number) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Converts CIELAB/LCH lightness to relative luminance.
 */
function getRelativeLuminanceFromLchLightness(lightness: number) {
  if (lightness <= 8) {
    return lightness / 903.2962962962963;
  }
  return ((lightness + 16) / 116) ** 3;
}

/**
 * Converts relative luminance to CIELAB/LCH lightness.
 */
function getLchLightnessFromRelativeLuminance(luminance: number) {
  if (luminance <= 216 / 24389) {
    return luminance * 903.2962962962963;
  }
  return 116 * Math.cbrt(luminance) - 16;
}

function getWcagLightnessTarget(parentLightness: number, isDark: boolean) {
  const luminance = getRelativeLuminanceFromLchLightness(parentLightness);
  const targetLuminance = isDark
    ? LCH_WCAG_CONTRAST_RATIO * (luminance + 0.05) - 0.05
    : (luminance + 0.05) / LCH_WCAG_CONTRAST_RATIO - 0.05;
  return roundToDecimals(
    getLchLightnessFromRelativeLuminance(clampNumber(targetLuminance, 0, 1)),
    4,
  );
}

/**
 * Returns whether `l` is inside the forbidden lightness interval. The value is
 * 0 outside `[la, lb]` and approaches 1 inside it.
 */
function getForbiddenRangeMask(
  currentLightness: Value,
  lowerBoundary: Value,
  upperBoundary: Value,
) {
  return fn.binary(
    fn.min(
      fn.sub(currentLightness, lowerBoundary),
      fn.sub(upperBoundary, currentLightness),
    ),
  );
}

/**
 * Keeps lightness outside the forbidden interval. When `l` enters it, the value
 * moves to `la` below the middle of the interval and to `lb` from the middle.
 *
 * The boundaries are macros that the browser expands at each reference, and its
 * style cost grows with the expanded length, so each boundary appears only
 * twice. The value is clamped between `min(l, la)` and `max(l, lb)`. Outside
 * the interval, the end on the side of `l` is `l`, and the distance from the
 * middle, scaled past any lightness, reaches it. Inside the interval, the ends
 * are `la` and `lb`, and the sign of that distance picks one.
 */
function getSafeLightness(
  currentLightness: Value,
  lowerBoundary: Value,
  upperBoundary: Value,
) {
  const middle = fn.half(fn.add(lowerBoundary, upperBoundary));
  const distanceFromMiddle = fn.mul(fn.sub(currentLightness, middle), 1e9);
  return fn.clamp(
    fn.min(currentLightness, lowerBoundary),
    distanceFromMiddle,
    fn.max(currentLightness, upperBoundary),
  );
}

/**
 * Resolves the offset lightness `nextLightness`, which an offset of `amount`
 * moves from `l`, out of the forbidden interval. An `amount` of 0 keeps it.
 *
 * Callers pass `alpha` as the next lightness, which a nested color computes
 * once. Rearranging the blend to `flipped + (1 - shouldFlip) * (entry -
 * flipped)` and factoring `lod` out of the distance comparison cuts repeated
 * expansions of `entryBoundary`, the forbidden bounds, and `lod` while
 * preserving the same algebraic result.
 */
function getLayerOffsetL(nextLightness: Value, amount: Value) {
  const entryBoundary = fn.add(
    forbiddenLb,
    fn.mul(offsetDirectionToLight, fn.sub(forbiddenLa, forbiddenLb)),
  );
  const inForbidden = getForbiddenRangeMask(
    nextLightness,
    forbiddenLa,
    forbiddenLb,
  );
  const unclampedFlippedL = fn.sub(fn.double(l), nextLightness);
  // Clamp the flipped candidate before comparing its distance from the source.
  const flippedL = fn.clamp01(unclampedFlippedL);
  // Only flip if it produces more distance from the original lightness.
  const shouldFlip = fn.binary(
    fn.mul(
      fn.sub(fn.double(l), flippedL, entryBoundary),
      vars.lightnessOffsetDirection,
    ),
  );
  // Write the forbidden blend with the short `unclampedFlippedL` twice instead
  // of repeating the expanded `entryBoundary`.
  const forbiddenL = fn.add(
    unclampedFlippedL,
    fn.mul(fn.invert(shouldFlip), fn.sub(entryBoundary, unclampedFlippedL)),
  );
  // The direction is 0 in the middle of its ramp at the dark threshold, where a
  // nonzero amount must still leave the lightness alone.
  const offsetEnabled = fn.binary(
    fn.abs(fn.mul(amount, vars.lightnessOffsetDirection)),
  );
  return fn.add(
    nextLightness,
    fn.mul(offsetEnabled, inForbidden, fn.sub(forbiddenL, nextLightness)),
  );
}

/**
 * Pushes `current` toward `target` only when it follows `direction`.
 */
function getDirectionalLightness(
  current: Value,
  target: Value,
  direction: Value,
) {
  return fn.add(
    current,
    fn.mul(direction, fn.relu(fn.mul(fn.sub(target, current), direction))),
  );
}

/**
 * Returns all CSS color interpolation methods for `color-mix()`.
 */
function getColorMixMethods() {
  const rectangular = [
    "srgb",
    "srgb-linear",
    "display-p3",
    "a98-rgb",
    "prophoto-rgb",
    "rec2020",
    "lab",
    "oklab",
    "xyz",
    "xyz-d50",
    "xyz-d65",
  ];
  const polar = ["hsl", "hwb", "lch", "oklch"];
  const hueStrategies = ["shorter", "longer", "increasing", "decreasing"];
  return [
    ...rectangular,
    ...polar.flatMap((space) => [
      space,
      ...hueStrategies.map((strategy) => `${space} ${strategy} hue`),
    ]),
  ];
}

const ak = createNamespace("ak");
const _ak = createNamespace("_ak");
const hue = createNamespace("hue");
const chroma = createNamespace("chroma");
const mix = createNamespace("mix");
const color = createNamespace("color");
const spacing = createNamespace("spacing");
const radius = createNamespace("radius");

const contrast = createVar("--contrast", 0);
const globalContrastT = fn.div(fn.relu(contrast), CONTRAST_HIGH);

/**
 * Returns the LCH lightness that layerTextL quantizes: the layer lightness plus
 * its chroma times a boost on dark layers or a damping on light ones. The
 * result can leave the lightness range, because the LCH color that quantizes it
 * clamps its lightness.
 */
function getLayerTextLightness() {
  const boostSlope = roundToDecimals(
    LCH_LAYER_DARK_CHROMA_BOOST / LCH_LAYER_DARK_CHROMA_BOOST_MAX_L,
    6,
  );
  const dampingSlope = roundToDecimals(
    LCH_LAYER_LIGHT_CHROMA_DAMPING / LCH_LAYER_LIGHT_CHROMA_DAMPING_RANGE,
    6,
  );
  // The boost falls to 0 before the damping starts, and faster than the damping
  // falls, so the larger of the two lines is the boost while it is positive and
  // the damping after it. This costs fewer operations than a sum of masks, and
  // each operation adds to the style cost of every layer.
  if (
    LCH_LAYER_DARK_CHROMA_BOOST_MAX_L >
      LCH_LAYER_LIGHT_CHROMA_DAMPING_START_L ||
    boostSlope < dampingSlope
  ) {
    throw new Error("The chroma boost and damping of layer text overlap.");
  }
  const darkChromaBoost = fn.sub(
    LCH_LAYER_DARK_CHROMA_BOOST,
    fn.mul(boostSlope, l),
  );
  const lightChromaDamping = fn.clamp(
    -LCH_LAYER_LIGHT_CHROMA_DAMPING,
    fn.sub(
      roundToDecimals(dampingSlope * LCH_LAYER_LIGHT_CHROMA_DAMPING_START_L, 6),
      fn.mul(dampingSlope, l),
    ),
    0,
  );
  const chromaFactor = fn.min(
    LCH_LAYER_DARK_CHROMA_BOOST,
    fn.max(darkChromaBoost, lightChromaDamping),
  );
  return fn.add(l, fn.mul(c, chromaFactor));
}

// The contrast floors read a pack, which the comment above
// getContrastFloorRatio() describes. Inside an srgb-linear relative color from
// a pack, the channels scaled by `2 * alpha` are the packed color, and
// `2 * alpha - 1` is the encoded reference. Black is 0 in every linear space,
// so the pack decodes in any of them.
const packedRed = fn.mul(r, 2, alpha);
const packedGreen = fn.mul(g, 2, alpha);
const packedBlue = fn.mul(b, 2, alpha);
const packedReference = fn.sub(fn.mul(2, alpha), 1);

const textMinAlphaOnLightLayerExpr = fn.sub(1.386, fn.mul(l, 0.85));
const textMinAlphaOnDarkLayerExpr = fn.add(
  0.457,
  fn.mul(l, l, 1.45),
  fn.mul(
    fn.clamp01(
      fn.div(
        fn.relu(fn.sub(l, INK_DARK_MID_ALPHA_BOOST_START_L)),
        fn.sub(DARK_THRESHOLD_L, INK_DARK_MID_ALPHA_BOOST_START_L),
      ),
    ),
    INK_DARK_MID_ALPHA_BOOST,
  ),
);

const forbiddenLaBase = fn.sub(
  LA_BASE,
  fn.mul(fn.min(c, CHROMA_MAX), LA_CHROMA_SPREAD),
);
const forbiddenLbBase = fn.add(
  LB_BASE,
  fn.mul(fn.min(c, CHROMA_MAX), LB_CHROMA_SPREAD),
);

// Constants registered once as @property initial values. They only depend on
// color channels or fixed numeric constants.
const constantMathVars = {
  textForegroundContrastL: _ak.prop("tfcl", {
    initial: TEXT_FOREGROUND_CONTRAST_L,
  }),
  layerTextLightness: _ak.prop("ltlv", { initial: getLayerTextLightness() }),
  textMinAlphaOnLightLayer: _ak.prop("tmal", {
    initial: fn.add(textMinAlphaOnLightLayerExpr, fn.mul(c, 0.135)),
  }),
  textMinAlphaOnDarkLayer: _ak.prop("tmad", {
    initial: fn.add(textMinAlphaOnDarkLayerExpr, fn.mul(c, 0.135)),
  }),
  textMinAlphaBase: _ak.prop("tma", {
    initial: fn.add(
      fn.mul(LIGHT_L, textMinAlphaOnLightLayerExpr),
      fn.mul(DARK_L, textMinAlphaOnDarkLayerExpr),
      fn.mul(c, 0.135),
    ),
  }),
  // Keep the min/max at normal contrast, even though the chroma cap limits the
  // range. Removing them changes how Chromium rounds the color math.
  forbiddenLaNormal: _ak.prop("flan", {
    initial: fn.exp`max(${FORBIDDEN_RANGE_LA_MIN}, ${forbiddenLaBase})`,
  }),
  forbiddenLbNormal: _ak.prop("flbn", {
    initial: fn.exp`min(${FORBIDDEN_RANGE_LB_MAX}, ${forbiddenLbBase})`,
  }),
  // `2 * DARK_L - 1`, written with one clamp. Offset utilities expand it many
  // times, so its length counts. Doubling is exact in floating point, so the
  // value is the same.
  lightnessOffsetDirection: _ak.prop("lod", {
    initial: fn.clamp(
      -1,
      fn.sub(fn.mul(fn.sub(DARK_THRESHOLD_L, l), 2e6), 1),
      1,
    ),
  }),
  // The contrast floor stages repeat these two terms many times. A stage reads
  // them by name inside a relative color from a pack, so each compiled floor
  // rule holds the formulas once here instead of once per use.
  packedClippedLuminance: _ak.prop("pcl", {
    initial: getClippedLuminance(packedRed, packedGreen, packedBlue),
  }),
  packedFlaredReference: _ak.prop("pfr", {
    initial: getContrastFlaredReference(packedReference),
  }),
};

const disabledVars = {
  contrastScale: _ak.prop.number("contrast-scale", {
    inherits: true,
    initial: 1,
  }),
  textContrastScale: _ak.prop.number("text-contrast-scale", {
    inherits: true,
    initial: 1,
  }),
  disabledContrastScale: ak.prop.number("disabled-contrast-scale", {
    inherits: true,
    initial: DISABLED_CONTRAST_SCALE,
  }),
  disabledTextContrastScale: ak.prop.number("disabled-text-contrast-scale", {
    inherits: true,
    initial: DISABLED_TEXT_CONTRAST_SCALE,
  }),
};

// Utility-assigned math values. These depend on other vars and are resolved by
// layer/state pipeline utilities.
const layerMathVars = {
  contrastT: _ak.prop.zero("ct", { inherits: true }),
  layerContrastOn: _ak.prop("lco"),
  forbiddenLa: _ak.prop("fla", constantMathVars.forbiddenLaNormal),
  forbiddenLb: _ak.prop("flb", constantMathVars.forbiddenLbNormal),
  // Registered <number> constants used as var(--_ak-c*, <token>) so Tailwind
  // token-gates utility rules without evaluating the token at runtime.
  constNumberOne: _ak.prop.number("c1", { initial: 1 }),
  constNumberZero: _ak.prop.zero("c0"),
  constNumberNegOne: _ak.prop.number("cn1", { initial: -1 }),
  constSafeLightHigh: _ak.prop.number("cslh", { initial: 0.088 }),
  constSafeLightMax: _ak.prop.number("cslm", { initial: 0.165 }),
  constSafeDarkHigh: _ak.prop.number("csdh", { initial: 0.19 }),
  layerIdlePushValue: _ak.prop.zero("lipv"),
  layerIdlePushEnabled: _ak.prop.zero("lipe"),
  layerModified: _ak.prop.zero("lm"),
  layerContrastBiasMask: _ak.prop.number("lcbm", { initial: 1 }),
  layerIdlePushResolvedL: _ak.prop("liprl"),
  // The idle color with the next lightness of ak-layer-push or a lightness
  // offset in its alpha. See layerIdleOffset.
  layerIdlePushNext: _ak.prop("lipn"),
  layerIdleOffsetNext: _ak.prop("lion"),
  // The state offset and the final stage each read the next lightness from the
  // alpha of a relative color. See layerState and layer.
  layerStateOffsetNextL: _ak.prop("lsonl"),
  layerPushNext: _ak.prop("lpn"),
  layerPushValue: _ak.prop.zero("lpv"),
  // Optional overrides for the final stage lightness: ak-layer-max-c-auto sets
  // layerFinalL to `l`, guaranteed-safe offsets set layerOffsetFinalL to `l`,
  // and ak-state-push-* sets layerPushFinalL to the safe pushed lightness.
  layerFinalL: _ak.prop("lfl"),
  layerOffsetFinalL: _ak.prop("lofl"),
  layerPushFinalL: _ak.prop("lpfl"),
  // Parent-relative offset fast-path state. Offset utilities read parent
  // direction (-1 light, +1 dark) and safe max offset at contrastT = 0, then
  // encode the active branch into layerIdleOffsetMode (-1 fast light, 1 fast
  // dark, 2 zero-skip safe, 12 zero-skip unsafe, 0 full).
  layerParentDirection: _ak.prop.zero("lpd"),
  layerParentSafeMax: _ak.prop.zero("lpm"),
  layerIdleOffsetMode: _ak.prop.zero("lios"),
  layerOffsetCustom: _ak.prop.zero("lioc"),
  // Set by utilities that require layerIdleOffset even when offset amount is 0
  // (layer-push-*, layer-min-l-*, layer-max-l-*, and lightness
  // layer-min/max-*).
  layerOffsetFullMode: _ak.prop("liof"),
  layerAfterOffsetMod: _ak.prop.zero("laom"),
  edgePushDirection: _ak.var("epd", -1),
  // Set only by non-default edge utilities, so layers without them evaluate
  // only the compact default edge.
  edgeFull: _ak.prop("edf"),
  // Empty where an edge utility applies. See edgeComputeGate.
  edgeComputeFlag: _ak.prop("edcf"),
  // Never set, so a value that reads it is missing.
  unset: _ak.var("u"),
  // Modifiers set the first flag. The second includes both modified layers and
  // layers that can't reuse their parent's color. See layerComputeGate.
  layerComputeFlag: _ak.prop("lcf"),
  layerContextComputeFlag: _ak.prop("lccf"),
  // The contrast, P3 chroma cap, and edge push direction of the parent layer,
  // routed through layerContext.
  layerContrastContext: _ak.var("lctc"),
  layerParentContrast: _ak.prop("lpct"),
  // Replaces the contrast signature that a layer passes to its children. See
  // layerChromaBoundDeclarations.
  layerChildContrast: _ak.prop("lchc"),
  layerFadeDirection: _ak.var("lfd", -1),
};

// Theme-level tokens consumed by --value(--chroma-*) and --value(--hue-*).
const themeTokenVars = {
  chromaSrgbMax: chroma.var("srgb-max", CHROMA_MAX_SRGB),
  chromaP3Max: chroma.var("p3-max", CHROMA_MAX_P3),
  chromaRec2020Max: chroma.var("rec2020-max", CHROMA_MAX_REC2020),
  hueWarm: hue.var("warm", 90),
  hueCool: hue.var("cool", 220),
};

// Color pipeline stages and exported visual tokens. Optional stage values use a
// registered `<color>` property paired with a non-inheriting `*` pointer (no
// initial value) set only by the utilities that activate that stage, so
// elements without those utilities neither evaluate nor scan those stages. The
// pointers must not inherit, or a stage would leak into child layers.
const layerColorVars = {
  layerIdleBaseValue: _ak.prop.canvas("libv"),
  layerIdleBase: _ak.prop("lib"),
  layerIdleOffsetValue: _ak.prop.canvas("liov"),
  layerIdleOffset: _ak.prop("lio"),
  layerIdleClamp: _ak.prop("lic"),
  layerIdle: _ak.prop("li"),
  layerStateChannelsValue: _ak.prop.canvas("lscv"),
  layerStateChannels: _ak.prop("lsc"),
  layerAutoSafeValue: _ak.prop.canvas("lasv"),
  layerAutoSafe: _ak.prop("las"),
  layerL: _ak.prop.canvas("ll", { inherits: true }),
  // Layers and outlines set it only where if() doesn't work, for the container
  // query fallback of ak-text.
  layerTextL: _ak.prop.canvas("ltl", { inherits: true }),
  // The parent layer's quantized text lightness, which the if() chain of
  // ak-text reads from the element's own computed style, even when the same
  // element is also a layer. Registered so style() comparisons match computed
  // colors rather than token streams. It does not inherit, so only that element
  // computes it.
  //
  // Where if() works, ak-text computes it from the parent layer color. The
  // parity copies hold the value of each layer for the ak-outset fallback where
  // if() doesn't work. A layer keeps its parent layer's copy on the parity it
  // does not provide.
  layerTextLContext: _ak.prop.canvas("ltlc"),
  layerTextLContextEven: _ak.prop.canvas("ltlc-even", { inherits: true }),
  layerTextLContextOdd: _ak.prop.canvas("ltlc-odd", { inherits: true }),
  // Parity copies of layerL routed through layerContext. A layer keeps its
  // parent layer's copy on the parity it does not provide, so ak-outset can
  // query the layer two levels up through it.
  layerLContext: _ak.var("llc"),
  layerLContextEven: _ak.prop.canvas("llc-even", { inherits: true }),
  layerLContextOdd: _ak.prop.canvas("llc-odd", { inherits: true }),
  // Parity copies of the scheme and band, which the ak-outset-* variants query
  // in the same way. They copy the computed colors, so they cost each layer
  // less than another relative color.
  layerSchemeContext: _ak.var("lsct"),
  layerSchemeContextEven: _ak.prop.color("lsct-even", {
    inherits: true,
    initial: "transparent",
  }),
  layerSchemeContextOdd: _ak.prop.color("lsct-odd", {
    inherits: true,
    initial: "transparent",
  }),
  layerBandContext: _ak.var("lbct"),
  layerBandContextEven: _ak.prop.color("lbct-even", {
    inherits: true,
    initial: "transparent",
  }),
  layerBandContextOdd: _ak.prop.color("lbct-odd", {
    inherits: true,
    initial: "transparent",
  }),
  // Set by every layer and not inherited, so that a container query can tell a
  // layer from the elements inside it. It is 1 on a layer that can have another
  // surface around it, which is every layer except the root and the body.
  layerFlag: _ak.prop("lf"),
  layerCanvasFlag: _ak.prop("lcvf"),
  // Written only by ak-outset and read before the values of the parent layer.
  // They do not inherit, so descendants keep measuring from their own parent.
  outsetDirection: _ak.prop("osd"),
  outsetParentL: _ak.prop("ospl"),
  outsetTextDirection: _ak.prop("ostd"),
  outsetTextParentL: _ak.prop("ostpl"),
  outsetTextAccessibleL: _ak.prop("ostal"),
  outsetTextChromaCap: _ak.prop("ostcc"),
  // The color of the layer that holds the parent layer, from which ak-text
  // computes its text step where if() works. Written only by ak-outset.
  outsetTextLayer: _ak.prop("ostly"),
  // Comes before the parent color of a layer, where ak-outset writes a word
  // that makes the color invalid. See layerParentValue.
  outsetParentGate: _ak.prop("ospg"),
  // This must not match the light/dark style queries until an ancestor layer
  // provides an actual scheme color.
  layerScheme: _ak.prop.color("ls", { inherits: true, initial: "transparent" }),
  layerBand: _ak.prop.black("lbd", { inherits: true }),
  layerBaseValue: _ak.prop.canvas("lbv"),
  layerBase: _ak.prop("lb"),
  layer: ak.prop.canvas("layer", { inherits: true }),
  layerParentContext: _ak.var("lpc"),
  layerEdgeContext: _ak.var("lec"),
  layerEdgeSourceContext: _ak.var("lesc"),
  // The color of the parent layer. It is a registered color that inherits, so
  // where ak-outset makes it invalid, the layer takes the value of its parent
  // layer, which is the color around that layer. This way, the two utilities
  // never write the same property on one element, where the cascade could pick
  // the wrong one.
  layerParentValue: _ak.prop.canvas("lpcv", { inherits: true }),
  layerParent: ak.var("layer-parent", "canvas"),
  edge: ak.prop.black("edge", { inherits: true }),
  text: ak.prop.black("text", { inherits: true }),
  outline: ak.var("outline", "canvastext"),
};

const layerContrastMathVars = {
  layerContrastDirection: _ak.prop.zero("lcd"),
  layerContrastParentL: _ak.prop.zero("lcpl"),
};

const outlineMathVars = {
  outlinePushDirection: _ak.prop.number("opd", { initial: 1 }),
  outlineParentL: _ak.prop.zero("opl"),
  // Set only by outline channel utilities, so ak-outline without them skips the
  // inner channel-adjustment relative color.
  outlineAdjusted: _ak.prop("oa"),
};

const textMathVars = {
  // The values of the parent layer's text step, which ak-text unpacks into the
  // numbers below. getTextStepValues() describes the format.
  textStepValues: _ak.prop("tsv", {
    initial: getTextStepValues({
      parentL: 0,
      accessibleL: LCH_LIGHTNESS_MAX,
      chromaCap: LCH_TEXT_CHROMA_CAP,
    }),
  }),
  textContrastDirection: _ak.prop.number("tcd", { initial: 1 }),
  textParentL: _ak.prop.zero("tpl"),
  textAccessibleL: _ak.prop.number("tal", { initial: LCH_LIGHTNESS_MAX }),
  textChromaCap: _ak.prop.number("tcc", {
    initial: LCH_TEXT_CHROMA_CAP,
  }),
};

// Stages of the edge contrast floor. Only ak-edge-contrast sets them, so other
// elements skip the math. The stages are registered colors, so each one is
// computed once per element.
const edgeContrastVars = {
  // The parent luminance that both contrast floors compare with. An element
  // with both floors sets it twice to the same value.
  contrastReference: _ak.prop.color("ecf", { initial: "transparent" }),
  edgeContrastRatio: _ak.prop.number("ecr", {
    initial: EDGE_CONTRAST_RATIO,
  }),
  edgeContrastNeutralPack: _ak.prop.color("ecnp", { initial: "transparent" }),
  edgeContrastNeutral: _ak.prop.color("ecn", { initial: "transparent" }),
  edgeContrastNeutralEdge: _ak.prop.color("ecne", { initial: "transparent" }),
  edgeContrastColoredPack: _ak.prop.color("eccp", { initial: "transparent" }),
  edgeContrastColored: _ak.prop.color("ecc", { initial: "transparent" }),
  edgeContrastColoredMoved: _ak.prop.color("eccm", { initial: "transparent" }),
  edgeContrastColoredRepack: _ak.prop.color("eccr", {
    initial: "transparent",
  }),
  // Unset unless ak-edge-contrast applies, so ak-layer falls back to the
  // regular edge. They don't inherit, so nested layers keep their own edge.
  edgeFloor: _ak.prop("edge-floor"),
  edgeFloorNeutral: _ak.prop("edge-floor-neutral"),
  edgeFloorColored: _ak.prop("edge-floor-colored"),
};

// Stages of the layer contrast floor. Only ak-layer-contrast sets them, and
// they reuse the packing of the edge floor.
const layerContrastFloorVars = {
  layerContrastRatio: _ak.prop.number("lcr", { initial: 1 }),
  layerContrastPack: _ak.prop.color("lcp", { initial: "transparent" }),
  layerContrastColored: _ak.prop.color("lcc", { initial: "transparent" }),
  layerContrastMoved: _ak.prop.color("lcm", { initial: "transparent" }),
  layerContrastRepack: _ak.prop.color("lcrp", { initial: "transparent" }),
  // Unset unless ak-layer-contrast applies, so ak-layer keeps its idle color.
  // It doesn't inherit, so nested layers keep their own idle color.
  layerIdleFloor: _ak.prop("layer-idle-floor"),
};

const frameVars = {
  frameRadius: ak.prop.len("frame-radius", {
    inherits: true,
    initial: "0px",
  }),
  framePadding: ak.prop.len("frame-padding", {
    inherits: true,
    initial: "0px",
  }),
  // ak-frame-gap-* sets it, and a frame without it sets 0px, so a nested frame
  // never reads the gap of a frame around it. Other elements read the gap of
  // the nearest frame or element with ak-frame-gap-*.
  frameGap: ak.prop.len("frame-gap", { inherits: true, initial: "0px" }),
  frameMargin: ak.prop.len("frame-margin", { initial: "0px" }),
  frameBorder: ak.prop.len("frame-border", { initial: "0px" }),
  frameRing: ak.prop.len("frame-ring", { initial: "0px" }),
  // The surface under the frame edge. Custom edge drawings paint it under their
  // strokes so they match the frame edge.
  frameBackdrop: ak.prop("frame-backdrop"),
  frameJoinRingShadow: _ak.prop("frame-join-ring-shadow"),
  frameParentRadiusContext: _ak.var("fprc"),
  frameParentPaddingContext: _ak.var("fppc"),
  frameParentBorderContext: _ak.var("fpbc"),
  frameParentBorderingBorderContext: _ak.var("fpbbc"),
  frameParentBorderingRingContext: _ak.var("fpbgc"),
  frameParentRowContext: _ak.var("fpwc"),
  frameParentCornerStartStartContext: _ak.var("fpcss"),
  frameParentCornerStartEndContext: _ak.var("fpcse"),
  frameParentCornerEndStartContext: _ak.var("fpces"),
  frameParentCornerEndEndContext: _ak.var("fpcee"),
  frameBorderingDarkening: _ak.var("fbd"),
};

const vars = {
  contrast,
  ...constantMathVars,
  ...disabledVars,
  ...layerMathVars,
  ...themeTokenVars,
  ...layerColorVars,
  ...layerContrastMathVars,
  ...outlineMathVars,
  ...textMathVars,
  ...edgeContrastVars,
  ...layerContrastFloorVars,
  ...frameVars,
};

const inputs = {
  layerColor: _ak.prop("layer-color"),
  // The relative channels, here and of the state color below, default to 0
  // where they are read. An unset custom property, as in
  // `ak-layer-lighten-(--x)`, makes them missing, not initial, and would give
  // the layer the canvas color.
  layerIdleRelativeL: _ak.prop("layer-idle-relative-lightness", 0),
  layerIdleRelativeC: _ak.prop("layer-idle-relative-chroma", 0),
  layerIdleRelativeH: _ak.prop("layer-idle-relative-hue", 0),
  layerIdleLOffset: _ak.prop("layer-idle-lightness-offset", { initial: 0 }),
  // The arbitrary value of an offset utility, which is missing when its custom
  // property is unset, and the same value with 0 in place of a missing one. See
  // getLayerOffsetDeclarations.
  layerIdleLOffsetRaw: _ak.prop("lior"),
  layerIdleLOffsetOrZero: _ak.prop("lioz"),
  // Registered <number> mirror of the offset amount for if() fast paths. Uses
  // -999 as sentinel initial value so arbitrary relative-channel expressions
  // like `ak-layer-[calc(l+0.1)]` (invalid as <number> outside oklch()) never
  // match `0` or the safe range and fall back to the general offset formula.
  layerIdleLOffsetAmount: _ak.prop.number("lioa", { initial: -999 }),
  layerIdleLOffsetL: _ak.prop("layer-idle-lightness-offset-resolved"),
  layerIdlePushL: _ak.prop("layer-idle-push-lightness", { initial: 0 }),
  // An unset custom property, as in `ak-layer-contrast-(--x)`, makes the amount
  // missing, not initial, so the default also applies where the amount is read.
  layerIdleContrastL: _ak.prop(
    "layer-idle-contrast-lightness",
    LAYER_CONTRAST_DEFAULT_AMOUNT,
  ),
  layerL: _ak.prop("layer-lightness"),
  layerC: _ak.prop("layer-chroma"),
  layerH: _ak.prop("layer-hue"),
  // The limits, here and of the text color below, have their default where they
  // are read. An unset custom property, as in `ak-layer-min-(--x)`, makes them
  // missing, not initial, and the color that reads them would be invalid.
  layerLMin: _ak.prop("layer-lightness-min", 0),
  layerLMax: _ak.prop("layer-lightness-max", 1),
  layerCMin: _ak.prop("layer-chroma-min", 0),
  layerCMax: _ak.prop("layer-chroma-max", vars.chromaP3Max),
  layerRelativeL: _ak.prop("layer-relative-lightness", 0),
  layerRelativeC: _ak.prop("layer-relative-chroma", 0),
  layerRelativeH: _ak.prop("layer-relative-hue", 0),
  layerLOffsetDelta: _ak.prop("layer-lightness-offset-delta", { initial: 0 }),
  layerLOffsetL: _ak.prop("layer-lightness-offset-resolved"),
  layerPushL: _ak.prop("layer-push-lightness", { initial: 0 }),
  layerMix: _ak.prop("layer-mix"),
  layerFade: _ak.prop("layer-fade"),
  layerFadeAmount: _ak.prop("layer-fade-amount", "50%"),
  layerMixMethod: _ak.prop("layer-mix-method", "oklab"),
  layerMixAmount: _ak.prop("layer-mix-amount", "50%"),
  layerMixColor: _ak.prop("layer-mix-color", vars.layerParent),
  edgeColor: _ak.prop("edge-color"),
  // The edge inputs, and the outline inputs below, have their default where
  // they are read. An unset custom property, as in `ak-edge-push-(--x)`, makes
  // them missing, not initial, and the color that reads them would be invalid.
  edgeRelativeL: _ak.prop("edge-relative-lightness", 0),
  edgeRelativeC: _ak.prop("edge-relative-chroma", 0),
  edgeRelativeH: _ak.prop("edge-relative-hue", 0),
  edgePushL: _ak.prop("edge-push-lightness", 1),
  edgeLMin: _ak.prop("edge-lightness-min", 0),
  edgeLMax: _ak.prop("edge-lightness-max", 1),
  edgeCMin: _ak.prop("edge-chroma-min", 0),
  edgeCMax: _ak.prop("edge-chroma-max", vars.chromaP3Max),
  edgeL: _ak.prop("edge-lightness"),
  edgeC: _ak.prop("edge-chroma"),
  edgeH: _ak.prop("edge-h"),
  edgeA: _ak.prop("edge-alpha", 0.1),
  textPushL: _ak.prop("text-push-lightness", 0),
  // Typed, so the layer utility's style query reads a resolved number: an
  // amount written as `calc(100 / 100)` counts as 1 and skips the ink formula.
  textA: _ak.prop.number("text-alpha", { initial: 1, inherits: true }),
  textColor: _ak.prop("text-color"),
  // The relative channels, and the push above, default to 0 where they are
  // read. An unset custom property, as in `ak-text-lighten-(--x)`, makes them
  // missing, not initial, and would give the text the color of its parent.
  textRelativeL: _ak.prop("text-relative-lightness", 0),
  textRelativeC: _ak.prop("text-relative-chroma", 0),
  textRelativeH: _ak.prop("text-relative-hue", 0),
  textL: _ak.prop("text-lightness"),
  textLMin: _ak.prop("text-lightness-min", 0),
  textLMax: _ak.prop("text-lightness-max", 1),
  textC: _ak.prop("text-chroma"),
  textCMin: _ak.prop("text-chroma-min", 0),
  textCMax: _ak.prop("text-chroma-max", vars.chromaP3Max),
  textH: _ak.prop("text-hue"),
  outlinePushL: _ak.prop("outline-push-lightness", 0),
  outlineColor: _ak.prop("outline-color"),
  outlineRelativeL: _ak.prop("outline-relative-lightness", 0),
  outlineRelativeC: _ak.prop("outline-relative-chroma", 0),
  outlineRelativeH: _ak.prop("outline-relative-hue", 0),
  outlineL: _ak.prop("outline-lightness"),
  outlineLMin: _ak.prop("outline-lightness-min", 0),
  outlineLMax: _ak.prop("outline-lightness-max", 1),
  outlineC: _ak.prop("outline-chroma"),
  outlineCMin: _ak.prop("outline-chroma-min", 0),
  outlineCMax: _ak.prop("outline-chroma-max", vars.chromaP3Max),
  outlineH: _ak.prop("outline-hue"),
  frameRadius: _ak.prop.len("frame-radius", { initial: "0px" }),
  framePadding: _ak.prop.len("frame-padding", { initial: "0px" }),
  // Unset without ak-frame-gap-*, so that a frame without it keeps the normal
  // gap and ak-frame-join-auto can follow its padding instead.
  frameGap: _ak.prop("frame-gap"),
  // The gap as a length, which ak-frame publishes. A gap that isn't a length,
  // such as a percentage or a unitless 0 with the 0lh term, takes the initial
  // value instead of the gap of a frame around it.
  frameGapLength: _ak.prop.len("frame-gap-length", { initial: "0px" }),
  frameMargin: _ak.prop.len("frame-margin", { initial: "0px" }),
  frameBorder: _ak.prop.len("frame-border", { initial: "0px" }),
  frameRing: _ak.prop.len("frame-ring", { initial: "0px" }),
  frameBordering: _ak.prop.len("frame-bordering", { initial: "0px" }),
  // The surface ak-frame-backdrop paints under an inherited border, and the
  // surface that the border covers there.
  frameBackdrop: _ak.prop("frame-backdrop"),
  frameBorderBackdrop: _ak.prop("frame-border-backdrop"),
  // The surface under the edge of a frame with a ring utility (used in the
  // non-if() fallback). A ring paints over the parent layer, so frames without
  // one skip the mix.
  frameRingBackdrop: _ak.prop("frame-ring-backdrop"),
  // Set to 1 by the utilities that draw a ring: ak-frame-ring,
  // ak-frame-bordering, their value variants, and ak-frame-bordering-inherit.
  // Used by the non-if() ring backdrop fallback.
  frameRingOn: _ak.prop("frame-ring-on"),
  // Set by ak-frame-backdrop, so an inherited adaptive edge stays a border.
  frameBackdropOn: _ak.prop.zero("frame-backdrop-on"),
  // Set by ak-frame-bordering-inherit where its edge lies on a parent ring.
  frameOnParentRing: _ak.prop.zero("frame-on-parent-ring"),
  // The edge widths of a frame with a border, ring, or bordering utility. Only
  // those utilities set them, so other frames pass on their parent's widths.
  frameBorderingBorder: _ak.prop("frame-bordering-border"),
  frameBorderingRing: _ak.prop("frame-bordering-ring"),
  // Empty on frames that own their corners (radius, force, cover, border, ring,
  // or bordering utilities). Unset frames pass their parent's corners through.
  frameCorners: _ak.prop("frame-corners"),
  frameOwnRadius: _ak.prop("frame-own-radius"),
  frameOwnBorder: _ak.prop("frame-own-border"),
  frameRow: _ak.prop.zero("frame-row", { inherits: true }),
  frameStart: _ak.prop.zero("frame-start"),
  frameEnd: _ak.prop.zero("frame-end"),
  // The radius that ak-frame uses instead of the radius it gets from its parent
  // frame.
  frameForcedRadius: _ak.prop("frame-forced-radius"),
  // Set only by ak-frame-inner, so other frames skip the inner distance math.
  frameInnerDistance: _ak.prop.len("frame-inner-distance", { initial: "0px" }),
  frameDeclaredRadius: _ak.prop("frame-declared-radius"),
  // Empty on frames with a radius utility so nested ramp math becomes IACVT on
  // frames without one.
  frameRadiusOn: _ak.prop("frame-radius-on"),
  // The border that a frame provides to the frames inside it. A registered
  // length resolves to a plain length, so the value that passes through nested
  // frames doesn't grow with each level.
  frameProvidedBorder: _ak.prop.len("frame-provided-border", {
    initial: "0px",
  }),
  frameHalfHeight: _ak.prop.len("frame-half-height", { initial: "0px" }),
  frameRampRadius: _ak.prop.len("frame-ramp-radius", { initial: "0px" }),
  frameDivide: _ak.prop.len("frame-divide", { initial: "0px" }),
  frameJoinActive: _ak.prop.zero("frame-join-active"),
  frameJoinFill: _ak.prop.zero("frame-join-fill"),
  // Keep joining scoped to the immediate parent.
  frameJoin: _ak.prop("frame-join", { initial: 0 }),
  // The space between the items that ak-frame-join-auto compares with zero. A
  // registered length, so that equal zero lengths and expressions match.
  frameJoinGap: _ak.prop.len("frame-join-gap", { initial: "0px" }),
};

const theme = at.theme(
  set(vars.contrast),
  set(vars.chromaSrgbMax),
  set(vars.chromaP3Max),
  set(vars.chromaRec2020Max),
  set(chroma.var("grayscale", 0)),
  set(chroma.var("muted", 0.05)),
  set(chroma.var("balanced", 0.15)),
  set(chroma.var("vivid", 0.22)),
  set(chroma.var("neon", 0.32)),
  set(vars.hueWarm),
  set(vars.hueCool),
  set(hue.var("red", 29.23)),
  set(hue.var("orange", 70.67)),
  set(hue.var("yellow", 109.77)),
  set(hue.var("green", 142.5)),
  set(hue.var("cyan", 194.77)),
  set(hue.var("blue", 264.05)),
  set(hue.var("magenta", 328.36)),
  set(hue.var("complementary", fn.add(h, 180))),
  set(hue.var("split1", fn.add(h, 150))),
  set(hue.var("split2", fn.sub(h, 150))),
  set(hue.var("analogous1", fn.add(h, 30))),
  set(hue.var("analogous2", fn.sub(h, 30))),
  set(hue.var("triadic1", fn.add(h, 120))),
  set(hue.var("triadic2", fn.sub(h, 120))),
  set(hue.var("tetradic1", fn.add(h, 120))),
  set(hue.var("tetradic2", fn.add(h, 180))),
  set(hue.var("tetradic3", fn.add(h, 300))),
  set(hue.var("square1", fn.add(h, 90))),
  set(hue.var("square2", fn.add(h, 180))),
  set(hue.var("square3", fn.add(h, 270))),
  ...getColorMixMethods().map((method) =>
    set(mix.var(method.replaceAll(" ", "-"), method)),
  ),
);

const dark = createVariant(
  "ak-dark",
  at.container(fn.style(vars.layerScheme, "oklch(1 0 0)"), set("@slot")),
);

const light = createVariant(
  "ak-light",
  at.container(fn.style(vars.layerScheme, "oklch(0 0 0)"), set("@slot")),
);

// Parses as a valid declaration only in browsers that support if().
const IF_SUPPORTS_CONDITION = "(color: if(else: red))";

// The condition of the @supports rule that Tailwind writes for color-mix().
const COLOR_MIX_SUPPORTS_CONDITION = "(color: color-mix(in lab, red, red))";

/**
 * Wraps declarations that use color-mix() with variables. Tailwind compiles
 * each of them outside this rule twice: a fallback copy without color-mix(),
 * then the declaration in an @supports rule of its own. From version 4.2, it
 * skips the fallback inside an @supports rule whose condition contains
 * `color-mix(`. Each browser with the relative colors and style queries that
 * the utilities need also has color-mix(), so the fallback only adds size to
 * each compiled variant. The build fails for a color-mix() declaration outside
 * this rule.
 * https://github.com/tailwindlabs/tailwindcss/pull/19450
 */
function withColorMixSupport(...children: AtRule["children"]) {
  return at.supports(COLOR_MIX_SUPPORTS_CONDITION, ...children);
}

const darkHigh = createVariant(
  "ak-dark-high",
  at.container(
    fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_DARK_HIGH })),
    set("@slot"),
  ),
);

const darkLow = createVariant(
  "ak-dark-low",
  at.container(
    fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_DARK_LOW })),
    set("@slot"),
  ),
);

const lightLow = createVariant(
  "ak-light-low",
  at.container(
    fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_LIGHT_LOW })),
    set("@slot"),
  ),
);

const lightHigh = createVariant(
  "ak-light-high",
  at.container(
    fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_LIGHT_HIGH })),
    set("@slot"),
  ),
);

const layerContext = createContext();
const edgeContext = createContext();

// A container query that matches the direct children of a layer.
const isLayer = fn.style(vars.layerFlag, 1);

interface CreateOutsetVariantParams {
  name: string;
  property: VarProperty;
  contextProperty: VarProperty;
  value: Value;
}

/**
 * Creates the counterpart of a light, dark, or band variant for an element with
 * ak-outset. Where the parent is a layer, it matches the value of the outer
 * layer, which the parent keeps on the parity that it does not provide. Where
 * the parent isn't a layer, it matches the nearest layer's value like the
 * regular variant.
 *
 * The regular variants don't follow ak-outset themselves. A container query
 * can't see the element it styles, so each of their rules would need a second
 * rule with a selector for ak-outset, which costs every element that uses them.
 */
function createOutsetVariant({
  name,
  property,
  contextProperty,
  value,
}: CreateOutsetVariantParams) {
  const outerQuery = layerContext.styleOpposite(contextProperty, value);
  const parentQuery = fn.style(property, value);
  return createVariant(
    name,
    // The outer parentheses let Tailwind negate the whole query for not-*.
    at.container(
      `((${isLayer} and (${outerQuery})) or ((not ${isLayer}) and ${parentQuery}))`,
      set("@slot"),
    ),
  );
}

const outsetDark = createOutsetVariant({
  name: "ak-outset-dark",
  property: vars.layerScheme,
  contextProperty: vars.layerSchemeContext,
  value: "oklch(1 0 0)",
});

const outsetLight = createOutsetVariant({
  name: "ak-outset-light",
  property: vars.layerScheme,
  contextProperty: vars.layerSchemeContext,
  value: "oklch(0 0 0)",
});

const outsetDarkHigh = createOutsetVariant({
  name: "ak-outset-dark-high",
  property: vars.layerBand,
  contextProperty: vars.layerBandContext,
  value: fn.oklch({ l: BAND_LEVEL_DARK_HIGH }),
});

const outsetDarkLow = createOutsetVariant({
  name: "ak-outset-dark-low",
  property: vars.layerBand,
  contextProperty: vars.layerBandContext,
  value: fn.oklch({ l: BAND_LEVEL_DARK_LOW }),
});

const outsetLightLow = createOutsetVariant({
  name: "ak-outset-light-low",
  property: vars.layerBand,
  contextProperty: vars.layerBandContext,
  value: fn.oklch({ l: BAND_LEVEL_LIGHT_LOW }),
});

const outsetLightHigh = createOutsetVariant({
  name: "ak-outset-light-high",
  property: vars.layerBand,
  contextProperty: vars.layerBandContext,
  value: fn.oklch({ l: BAND_LEVEL_LIGHT_HIGH }),
});

const root = rule(
  ":root",
  set.colorScheme("light dark"),
  at.variant("contrast-more", set(vars.contrast, CONTRAST_HIGH)),
);

utility(
  "disabled",
  set(vars.contrastScale, vars.disabledContrastScale),
  set(vars.textContrastScale, vars.disabledTextContrastScale),
);

const disabled = rule(
  ':where(:disabled, [disabled], [aria-disabled="true"])',
  at.apply`ak-disabled`,
);

/**
 * Scales local contrast controls by the global contrast preference.
 */
function getPushValue(value: Value) {
  return fn.mul(value, fn.add(1, fn.mul(vars.contrastT, 3.334)));
}

/**
 * Moves push values out of the forbidden band only when the target lightness
 * lands inside it. Targets already outside the band stay untouched. An
 * `enabled` mask of 0 turns the jump off.
 */
function getPushL(
  baseLightness: Value,
  directionToLight: Value,
  enabled: Value = 1,
) {
  const lowerBoundary = forbiddenLa;
  const upperBoundary = forbiddenLb;
  // Only values that land inside the forbidden range need a jump. Values that
  // are already outside the range may have crossed through it, but they are
  // already safe and should not be moved again.
  const baseLightnessInForbidden = getForbiddenRangeMask(
    baseLightness,
    lowerBoundary,
    upperBoundary,
  );
  const escapeBoundary = fn.add(
    lowerBoundary,
    fn.mul(directionToLight, forbiddenBandWidth),
  );
  return fn.clamp01(
    fn.add(
      baseLightness,
      fn.mul(
        enabled,
        baseLightnessInForbidden,
        fn.sub(escapeBoundary, baseLightness),
      ),
    ),
  );
}

/**
 * Resolves layer lightness from relative offset and optional absolute input.
 * `baseLightness` defaults to the context's `l` channel. It must not be
 * negative, which holds for color channels and clamped lightness.
 */
function getLayerL(
  relativeLightness: Value,
  absoluteLightness?: VarProperty,
  baseLightness: Value = l,
) {
  // Boost lightness up to LAYER_L_FLOOR only when the relative shift is
  // strictly positive: ak-layer-0 (no shift) and ak-layer-l-*/ak-layer-darken-*
  // downstream stages with rel=0 must preserve the current lightness. The floor
  // is 0 otherwise, so max() keeps the base, which appears only once.
  const flooredLightness = fn.max(
    baseLightness,
    fn.mul(LAYER_L_FLOOR, fn.binary(relativeLightness)),
  );
  const fallbackLightness = fn.add(flooredLightness, relativeLightness);
  return absoluteLightness
    ? fn.var(absoluteLightness, fallbackLightness)
    : fallbackLightness;
}

function getLimitedLayerL(
  relativeLightness: Value,
  absoluteLightness?: VarProperty,
) {
  return fn.clamp(
    inputs.layerLMin,
    getLayerL(relativeLightness, absoluteLightness),
    inputs.layerLMax,
  );
}

/**
 * Resolves layer chroma from relative offset and optional absolute input.
 */
function getLayerC(relativeChroma: Value, absoluteChroma?: VarProperty) {
  const fallbackChroma = fn.add(c, relativeChroma);
  return absoluteChroma
    ? fn.var(absoluteChroma, fallbackChroma)
    : fallbackChroma;
}

/**
 * Resolves layer hue from relative offset and optional absolute input.
 */
function getLayerH(relativeHue: Value, absoluteHue?: VarProperty) {
  const fallbackHue = fn.add(h, relativeHue);
  return absoluteHue ? fn.var(absoluteHue, fallbackHue) : fallbackHue;
}

/**
 * Container queries compare exact values, so layer lightness is quantized into
 * fixed buckets before descendants derive text direction from it.
 */
interface LayerLightnessStepsCallback {
  (
    parentLightness: number,
    isDark: boolean,
  ): (ReturnType<typeof set> | undefined)[];
}

function getQuantizedLayerLightnessSteps() {
  return Array.from({ length: QUANTIZED_LIGHTNESS_STEPS + 1 }, (_, index) =>
    roundToDecimals(index / QUANTIZED_LIGHTNESS_STEPS, 4),
  );
}

function getQuantizedLchLightnessSteps() {
  return Array.from({ length: LCH_QUANTIZED_LIGHTNESS_STEPS + 1 }, (_, index) =>
    roundToDecimals(index * LCH_QUANTIZED_LIGHTNESS_INTERVAL, 4),
  );
}

function mapLightnessSteps(
  getContainerQuery: (parentLightness: number) => string,
  callback: LayerLightnessStepsCallback,
) {
  return getQuantizedLayerLightnessSteps().flatMap((parentLightness) => {
    const isDark = parentLightness < DARK_THRESHOLD_L;
    const children = callback(parentLightness, isDark).filter(
      (child) => child != null,
    );
    if (children.length === 0) {
      return [];
    }
    return at.container(getContainerQuery(parentLightness), ...children);
  });
}

function mapLayerLightnessSteps(callback: LayerLightnessStepsCallback) {
  return mapLightnessSteps(
    (parentLightness) =>
      fn.style(vars.layerL, fn.oklch({ l: parentLightness })),
    callback,
  );
}

interface TextLightnessStep {
  parentLightness: number;
  contrastDirection: number;
  parentL: number;
  accessibleL: number;
  chromaCap: number;
}

/**
 * Writes the values of a text step as the arguments `min, middle, max`: the
 * parent lightness moved below the accessible lightness, which is in the
 * middle, and the chroma cap moved above it. ak-text then resolves one if()
 * chain instead of one for each value, and reads each value back with min(),
 * clamp(), or max(). Each number keeps at most the six significant digits that
 * the production CSS build keeps.
 */
function getTextStepValues({
  parentL,
  accessibleL,
  chromaCap,
}: Pick<TextLightnessStep, "parentL" | "accessibleL" | "chromaCap">) {
  return fn.join([
    roundToDecimals(parentL - TEXT_STEP_VALUES_OFFSET, 4),
    accessibleL,
    chromaCap + TEXT_STEP_VALUES_OFFSET,
  ]);
}

/**
 * Precomputed text values per quantized parent lightness. Both ak-text delivery
 * paths (the if() chain and the container query fallback) read this table, so
 * they always produce identical values.
 */
function getTextLightnessSteps(): TextLightnessStep[] {
  return getQuantizedLchLightnessSteps().map((parentLightness) => {
    const isDark = parentLightness < LCH_DARK_THRESHOLD_L;
    const contrastParentL = getConservativeLchParentLightness(
      parentLightness,
      isDark,
    );
    return {
      parentLightness,
      contrastDirection: isDark ? 1 : -1,
      parentL: contrastParentL,
      accessibleL: getWcagLightnessTarget(contrastParentL, isDark),
      chromaCap: getLchTextChromaCap(parentLightness, isDark),
    };
  });
}

function getConservativeLchParentLightness(
  parentLightness: number,
  isDark: boolean,
) {
  if (!isDark) {
    return parentLightness;
  }
  return Math.min(
    LCH_DARK_THRESHOLD_L,
    parentLightness + LCH_QUANTIZED_LIGHTNESS_INTERVAL,
  );
}

function getLchTextChromaCap(parentLightness: number, isDark: boolean) {
  if (isDark) {
    if (parentLightness >= LCH_TEXT_CHROMA_CAP_DARK_MID_MIN) {
      return LCH_TEXT_CHROMA_CAP_MID;
    }
    if (parentLightness >= LCH_TEXT_CHROMA_CAP_DARK_NEAR_MID_MIN) {
      return LCH_TEXT_CHROMA_CAP_NEAR_MID;
    }
    if (parentLightness >= LCH_TEXT_CHROMA_CAP_DARK_LOW_MIN) {
      return LCH_TEXT_CHROMA_CAP_LOW;
    }
    return LCH_TEXT_CHROMA_CAP_HIGH;
  }
  if (parentLightness <= LCH_TEXT_CHROMA_CAP_LIGHT_MID_MAX) {
    return LCH_TEXT_CHROMA_CAP_MID;
  }
  if (parentLightness <= LCH_TEXT_CHROMA_CAP_LIGHT_NEAR_MID_MAX) {
    return LCH_TEXT_CHROMA_CAP_NEAR_MID;
  }
  if (parentLightness <= LCH_TEXT_CHROMA_CAP_LIGHT_LOW_MAX) {
    return LCH_TEXT_CHROMA_CAP_LOW;
  }
  return LCH_TEXT_CHROMA_CAP_HIGH;
}

const idleLayerChannels = {
  l: getLayerL(inputs.layerIdleRelativeL, inputs.layerL),
  c: getLayerC(inputs.layerIdleRelativeC, inputs.layerC),
  h: getLayerH(inputs.layerIdleRelativeH, inputs.layerH),
};

const stateLayerChannels = {
  l: getLayerL(inputs.layerRelativeL),
  c: getLayerC(inputs.layerRelativeC),
  h: getLayerH(inputs.layerRelativeH),
};

const forbiddenLaWithContrast = fn.max(
  FORBIDDEN_RANGE_LA_MIN,
  fn.sub(forbiddenLaBase, fn.mul(vars.contrastT, LA_CONTRAST_SPREAD)),
);

const forbiddenLbWithContrast = fn.min(
  FORBIDDEN_RANGE_LB_MAX,
  fn.add(forbiddenLbBase, fn.mul(vars.contrastT, LB_CONTRAST_SPREAD)),
);

const edgeContrastValue = fn.mul(vars.contrastT, CONTRAST_SCALE);
const { forbiddenLa, forbiddenLb } = vars;

// These values depend on the color channels, so they are macros that each
// reference expands. The style cost of an element grows with the expanded
// length of each custom property that it sets, unregistered ones included.
// Utilities write them inline where they read them instead of in variables that
// each ak-layer element would set and pay for: only modifier utilities read the
// first two, and the idle stage reads the contrast bias once.
const offsetDirectionToLight = fn.clamp01(vars.lightnessOffsetDirection);
const forbiddenBandWidth = fn.sub(forbiddenLb, forbiddenLa);
const layerContrastBias = fn.mul(
  fn.neg(vars.contrastT),
  CONTRAST_SCALE,
  vars.lightnessOffsetDirection,
);

const layerBaseColor = fn.var(inputs.layerColor, vars.layerParent);
const layerIdleBase = fn.oklch(layerBaseColor, idleLayerChannels);
const layerIdleAfterBase = fn.var(vars.layerIdleBase, layerBaseColor);
const layerIdleMixed = fn.var(inputs.layerMix, layerIdleAfterBase);

/**
 * Offset utilities already apply the push and bounds. Read their color first so
 * the clamp does not expand the push expression a second time.
 */
function getLayerIdleClamp(minL: VarProperty, maxL: VarProperty) {
  return fn.var(
    vars.layerIdleOffset,
    fn.oklch(fn.var(vars.layerIdlePushNext, layerIdleMixed), {
      l: fn.var(vars.layerIdlePushResolvedL, fn.clamp(minL, l, maxL)),
      a: 1,
    }),
  );
}

const layerIdleClamp = getLayerIdleClamp(inputs.layerLMin, inputs.layerLMax);

// The fade stage follows the lightness offset, push, and bounds, so it fades
// the color that they produce. The mix comes before them and can't fade a push
// that always reaches its bound, such as on an inverted layer. Like the mix,
// the fade feeds the next stage as a plain var fallback.
// https://github.com/ariakit/ariakit/issues/8154
const layerIdleFaded = fn.var(
  inputs.layerFade,
  vars.layerIdleOffset,
  vars.layerIdleClamp,
  layerIdleMixed,
);

/**
 * Computes parent-relative contrast lightness. When `ak-layer-contrast` is
 * active, the direction is 1 or -1, and the lightness moves toward a target
 * derived from the parent layer's lightness rather than the current color's
 * lightness. When it is inactive, the direction is 0, which keeps `l`.
 */
function getContrastL(contrastValue: Value) {
  const direction = vars.layerContrastDirection;
  // Use the contrast value as the shift magnitude, pushed in the parent-
  // relative direction (positive = lighter, negative = darker).
  const parentShift = fn.mul(contrastValue, direction);
  const parentTargetL = fn.clamp01(
    fn.add(vars.layerContrastParentL, parentShift),
  );
  return getDirectionalLightness(l, parentTargetL, direction);
}

const layerContrastInactive = fn.sub(
  1,
  fn.mul(vars.layerContrastDirection, vars.layerContrastDirection),
);
const layerIdleContrastBias = fn.mul(
  layerContrastBias,
  layerContrastInactive,
  vars.layerContrastBiasMask,
);

// The idle color of ak-layer-contrast, which its floor reads.
const layerContrastIdle = fn.oklch(layerIdleFaded, {
  l: fn.add(
    getContrastL(getPushValue(inputs.layerIdleContrastL)),
    fn.mul(layerIdleContrastBias, fn.sub(1, vars.layerIdlePushEnabled)),
  ),
});

// Without ak-layer-contrast, the contrast direction is 0, which keeps `l` and
// the whole contrast bias, so the idle stage skips their terms.
const layerIdle = fn.oklch(layerIdleFaded, {
  l: fn.add(
    l,
    fn.mul(
      layerContrastBias,
      vars.layerContrastBiasMask,
      fn.sub(1, vars.layerIdlePushEnabled),
    ),
  ),
});

// Reads ak-layer-contrast's floor first, then the contrast-biased idle color
// when contrastT != 0, falling through directly to layerIdleFaded at normal
// contrast.
const layerIdleFinal = fn.var(
  vars.layerIdleFloor,
  vars.layerIdle,
  layerIdleFaded,
);

// Only state channel utilities (lighten/darken/saturate/desaturate/h-rotate)
// emit layerStateChannels; state offset and state push skip this relative color
// and read layerIdleFinal directly.
const layerStateChannelsColor = fn.oklch(layerIdleFinal, stateLayerChannels);

// The state color outside the forbidden interval, which the state offset moves.
const layerStateSafe = fn.oklch(
  fn.var(vars.layerStateChannels, layerIdleFinal),
  { l: getSafeLightness(l, forbiddenLa, forbiddenLb) },
);

// Store only the next lightness so the browser expands the inner color once.
// The offset reads the lightness from the alpha channel and restores opacity. A
// channel modifier without an offset keeps its safe lightness.
const layerStateOffsetNext = fn.oklch(layerStateSafe, {
  a: fn.var(vars.layerStateOffsetNextL, 1),
});
const layerState = fn.oklch(layerStateOffsetNext, {
  l: fn.var(inputs.layerLOffsetL, l),
  a: 1,
});

// The final stage folds push and auto-chroma safe lightness directly:
// ak-layer-max-c-auto sets layerAutoSafe (already safe) and layerFinalL to `l`,
// and ak-state-push-* sets layerPushNext (with pushed lightness in `alpha`) and
// layerPushFinalL to `getSafeLightness(alpha, ...)`. Adding 0 to `h` turns a
// missing hue (`none`) into a number without an extra relative color stage.
const layer = fn.oklch(
  fn.var(
    vars.layerPushNext,
    vars.layerAutoSafe,
    vars.layerBase,
    layerIdleFinal,
  ),
  {
    l: fn.var(
      vars.layerPushFinalL,
      vars.layerFinalL,
      vars.layerOffsetFinalL,
      getSafeLightness(l, forbiddenLa, forbiddenLb),
    ),
    c: fn.clamp(inputs.layerCMin, c, inputs.layerCMax),
    // Raw calc, because fn.add() drops the 0.
    h: fn.calc`${h} + 0`,
    a: 1,
  },
);

/**
 * Returns the quantized text lightness of a layer color, which picks the text
 * step of ak-text.
 */
function getLayerTextL(sourceColor: string | VarProperty) {
  return fn.lch(sourceColor, {
    l: fn.round(
      "down",
      vars.layerTextLightness,
      LCH_QUANTIZED_LIGHTNESS_INTERVAL,
    ),
    c: 0,
    h: 0,
  });
}

// A bare nested layer has the color of its parent layer, and so do the colors
// that only depend on that color, such as its scheme, band, and quantized
// lightness. Where the flag is missing, the values that start with this gate
// read a missing variable, so they are invalid at computed-value time. The
// properties that inherit then take the value of the parent layer instead of
// computing it again. The color stages take their initial value, because only
// the layer and state utilities read them, and those set a flag.
const layerComputeGate = fn.var(vars.layerContextComputeFlag);

/**
 * Starts an ak-layer value with the compute gate, so that a bare nested layer
 * inherits the value instead of computing it.
 */
function gateLayerValue(value: Value) {
  return fn.exp`${layerComputeGate} ${value}`;
}

// Packing contrastT, --chroma-p3-max, and edgePushDirection into the parent
// signature lets bare nested layers inherit both --ak-layer and --ak-edge from
// one style() check, while still recomputing when a child overrides --contrast
// or --chroma-p3-max, crosses a light/dark scheme flip, or sits inside an
// element with an edge utility or chroma bound.
const layerContrastSignature = fn.exp`${vars.contrastT} ${vars.chromaP3Max} ${vars.edgePushDirection}`;

// The signature that a layer passes to its children.
const layerChildContrastSignature = fn.var(
  vars.layerChildContrast,
  layerContrastSignature,
);

// Modifiers always compute, so only bare layers compare the parent signature. A
// bare layer computes where it has no parent layer to inherit colors from, or
// where its contrast, P3 chroma cap, or edge push direction differs from what
// its parent layer passes. WebKit gives an if() without a matching branch an
// empty value instead of a missing one, so the else branch reads a missing
// variable. Browsers without if() always compute.
const layerContextComputeFlagIf = fn.var(
  vars.layerComputeFlag,
  fn.if(
    [[`not ${fn.style(vars.layerParentContrast, layerContrastSignature)}`, ""]],
    vars.unset,
  ),
);

const edgeComputeGate = fn.var(
  vars.layerContextComputeFlag,
  vars.edgeComputeFlag,
);

function gateEdgeValue(value: Value) {
  return fn.exp`${edgeComputeGate} ${value}`;
}

// The chroma bounds apply after the final stage moves the lightness out of the
// forbidden range. A minimum chroma can widen the range of the final color, and
// a maximum above the default keeps chroma that a bare layer clamps, so a layer
// that computes the color again can change it. The utilities that set a bound
// pass a contrast signature that never matches to the children of the layer
// instead, so a bare child computes its colors.
// https://github.com/ariakit/ariakit/pull/8847#discussion_r4923213742
const layerChromaBoundDeclarations = set(vars.layerChildContrast, "none");

// ak-layer-min-* and ak-layer-max-* set a chroma bound only with a chroma
// token, so the flag reads the token too, and Tailwind drops it from their
// lightness forms, which a bare child computes to the same color.
const layerChromaTokenBoundDeclarations = set(
  vars.layerChildContrast,
  fn.exp`none ${fn.value(chroma)}`,
);

// The idle color and the two lightness bounds only need the contrast terms
// where a layer computes its own color at nonzero contrast.
const layerContrastOnIf = fn.if(
  [[`not ${fn.style(vars.contrastT, 0)}`, layerComputeGate]],
  vars.unset,
);

const edgeBaseColor = fn.var(inputs.edgeColor, vars.layer);
// Borders get a small extra push from the current contrast preference so they
// stay perceptible even when the user does not specify an edge push value.
const edgeDirectionalDelta = fn.add(inputs.edgePushL, edgeContrastValue);
const edgeDirectionalShift = fn.mul(
  edgeDirectionalDelta,
  vars.edgePushDirection,
);
// The directional push and the relative adjustments share one relative color:
// the pushed lightness feeds getLayerL as the base expression, skipping one
// relative color resolution per ak-layer element.
const edgeDirectionalL = fn.clamp01(fn.add(l, edgeDirectionalShift));
const edgeAlpha = fn.clamp01(fn.add(inputs.edgeA, edgeContrastValue));

// The edge channel utilities, applied to the channels of the base color.
const edgeChannels = {
  l: fn.clamp(
    inputs.edgeLMin,
    getLayerL(inputs.edgeRelativeL, inputs.edgeL, edgeDirectionalL),
    inputs.edgeLMax,
  ),
  c: fn.clamp(
    inputs.edgeCMin,
    getLayerC(inputs.edgeRelativeC, inputs.edgeC),
    inputs.edgeCMax,
  ),
  h: getLayerH(inputs.edgeRelativeH, inputs.edgeH),
};

/**
 * Applies the edge channel utilities to a base color.
 */
function getEdgeColor(baseColor: string) {
  return fn.oklch(baseColor, { ...edgeChannels, a: edgeAlpha });
}

const edge = getEdgeColor(edgeBaseColor);

// The edge without non-default edge utilities: their inputs are at initial
// values, and oklch() clamps `l` and `a` to [0, 1] natively.
const edgeDefault = fn.oklch(vars.layer, {
  l: fn.add(l, edgeDirectionalShift),
  c: fn.min(c, vars.chromaP3Max),
  a: fn.add(inputs.edgeA, edgeContrastValue),
});

// The contrast floors compare a color with the parent layer. CSS can't read a
// channel of one color as a number in another color in every engine, so a floor
// packs the parent luminance into the alpha of a color-mix(). Mixing an opaque
// color 50% with black at alpha `a` divides its channels by `1 + a` and sets
// alpha to `(1 + a) / 2`, which a relative color decodes.

/**
 * Applies the contrast preference, the disabled scale, and the rounding margin
 * to the ratio of a contrast floor.
 */
function getContrastFloorRatio(baseRatio: Value) {
  return fn.mul(
    fn.add(
      1,
      fn.mul(
        fn.sub(
          fn.mul(
            baseRatio,
            fn.add(1, fn.mul(vars.contrastT, CONTRAST_FLOOR_PREFERENCE_SCALE)),
          ),
          1,
        ),
        vars.contrastScale,
      ),
    ),
    CONTRAST_FLOOR_MARGIN,
  );
}

const edgeContrastRatio = getContrastFloorRatio(EDGE_CONTRAST_RATIO);

const layerContrastRatio = getContrastFloorRatio(
  fn.exp`pow(${LAYER_CONTRAST_RATIO_BASE}, ${fn.div(inputs.layerIdleContrastL, LAYER_CONTRAST_RATIO_STEP)})`,
);

/**
 * Returns the luminance of linear sRGB channels clipped to the sRGB gamut.
 * Browsers paint an out-of-gamut color clipped, and saturated layers often
 * leave sRGB, so the unclipped luminance can be far above or below the painted
 * one.
 */
function getClippedLuminance(red: Value, green: Value, blue: Value) {
  return fn.add(
    fn.mul(0.2126, fn.clamp01(red)),
    fn.mul(0.7152, fn.clamp01(green)),
    fn.mul(0.0722, fn.clamp01(blue)),
  );
}

// Black whose alpha is the log-encoded luminance of the parent layer.
const contrastReference = fn.exp`color(from ${vars.layerParent} srgb-linear 0 0 0 / ${fn.div(
  fn.exp`log(${fn.div(fn.add(getClippedLuminance(r, g, b), 0.05), 0.05)})`,
  CONTRAST_FLOOR_LOG_RANGE,
)})`;

/**
 * Packs an opaque copy of a color with the contrast reference.
 */
function getContrastPack(color: Value) {
  return fn.exp`color-mix(in xyz-d65, color(from ${color} srgb-linear ${r} ${g} ${b} / 1) 50%, ${vars.contrastReference} 50%)`;
}

/**
 * Makes a colored-edge stage invalid when the edge has no color, so neutral
 * edges skip the colored math. Mixing in 0% of the edge color keeps the stage
 * value as is.
 */
function gateColoredEdge(stage: VarProperty) {
  return fn.exp`color-mix(in xyz-d65, ${stage} 100%, ${fn.var(inputs.edgeColor)} 0%)`;
}

/**
 * Converts relative luminance to a gamma-encoded sRGB channel value.
 */
function getEncodedSrgb(luminance: Value) {
  return fn.max(
    0,
    fn.sub(
      fn.mul(
        1.055,
        fn.exp`pow(${fn.max(luminance, 0)}, ${CONTRAST_FLOOR_SRGB_EXPONENT})`,
      ),
      0.055,
    ),
  );
}

/**
 * Returns the luminance plus the 0.05 WCAG flare term from a log-encoded
 * reference value.
 */
function getContrastFlaredReference(encodedReference: Value) {
  return fn.mul(
    0.05,
    fn.exp`exp(${fn.mul(encodedReference, CONTRAST_FLOOR_LOG_RANGE)})`,
  );
}

/**
 * Returns the luminance that reaches the floor ratio against the reference.
 * Light parents need darker edges, and dark parents need lighter edges.
 */
function getEdgeContrastTarget(lighter: boolean) {
  const flaredReference = vars.packedFlaredReference;
  const flaredTarget = lighter
    ? fn.mul(flaredReference, vars.edgeContrastRatio)
    : fn.div(flaredReference, vars.edgeContrastRatio);
  return fn.sub(flaredTarget, 0.05);
}

/**
 * Returns the luminance that reaches the layer contrast ratio against the
 * reference, in the direction of the ak-layer-contrast shift. The ratio raised
 * to the direction multiplies on dark parents, divides on light parents, and is
 * 1 without a parent layer.
 */
function getLayerContrastTarget() {
  return fn.sub(
    fn.mul(
      vars.packedFlaredReference,
      fn.exp`pow(${vars.layerContrastRatio}, ${vars.layerContrastDirection})`,
    ),
    0.05,
  );
}

/**
 * Returns the LCH lightness of a gray with the target luminance.
 */
function getContrastTargetLchLightness(target: Value) {
  return fn.sub(
    fn.mul(
      116,
      fn.exp`pow(${fn.clamp01(target)}, ${CONTRAST_FLOOR_CUBE_ROOT})`,
    ),
    16,
  );
}

/**
 * Returns the factor that darkens a clipped color to the target luminance in
 * linear light.
 */
function getContrastFloorScale(target: Value, clippedLuminance: Value) {
  return fn.clamp01(fn.div(target, fn.max(clippedLuminance, 1e-6)));
}

/**
 * Returns the amount that tints a clipped color toward white to reach the
 * target luminance.
 */
function getContrastFloorTint(target: Value, clippedLuminance: Value) {
  return fn.clamp01(
    fn.div(
      fn.sub(target, clippedLuminance),
      fn.max(fn.sub(1, clippedLuminance), 1e-6),
    ),
  );
}

/**
 * Returns the colored stage of a contrast floor from a pack. The stage keeps
 * the pack alpha, which is 0.5 or more, for a color that moves, and sets it to
 * 0.25 for a color that passes. The LCH step reads both the flag and the
 * encoded reference from it.
 */
function getContrastStage(pack: Value, passes: Value) {
  return fn.exp`color(from ${pack} srgb-linear ${packedRed} ${packedGreen} ${packedBlue} / ${fn.sub(alpha, fn.mul(passes, fn.sub(alpha, CONTRAST_FLOOR_PASSING_ALPHA)))})`;
}

/**
 * Returns the LCH step of a contrast floor. A color that moves keeps its LCH
 * chroma and hue, takes the moved lightness, and is clipped to sRGB. A color
 * that passes skips the step, which would clamp its lightness to the LCH range.
 */
function getContrastMovedColor(stage: string | VarProperty, movedL: Value) {
  const moved = fn.binary(fn.sub(alpha, CONTRAST_FLOOR_PASSING_THRESHOLD));
  const clippedMoved = fn.exp`color(from ${fn.lch(stage, { l: movedL, a: moved })} srgb clamp(0, r, 1) clamp(0, g, 1) clamp(0, b, 1) / alpha)`;
  const unmoved = fn.exp`color(from ${stage} srgb-linear ${r} ${g} ${b} / ${fn.sub(1, moved)})`;
  return fn.exp`color-mix(in xyz-d65, ${clippedMoved} 50%, ${unmoved} 50%)`;
}

interface ContrastFloorChannelParams {
  // A packed channel of the repacked color.
  channel: Value;
  // Whether the repacked color keeps the part of the channel that sRGB clips.
  kept: Value;
  scale: Value;
  tint: Value;
}

/**
 * Returns a channel of the final stage of a contrast floor. The LCH step lands
 * within a few percent, because LCH lightness uses the D50 white point and
 * clipping moves luminance. This stage darkens the clipped channel in linear
 * light or tints it toward white to reach the target.
 */
function getContrastFloorChannel({
  channel,
  kept,
  scale,
  tint,
}: ContrastFloorChannelParams) {
  const clipped = fn.clamp01(channel);
  return fn.add(
    fn.mul(clipped, scale),
    fn.mul(tint, fn.sub(1, clipped)),
    fn.mul(kept, fn.sub(channel, clipped)),
  );
}

/**
 * Returns the declarations of the edge contrast floor for one parent scheme.
 */
function getEdgeContrastDeclarations(lighter: boolean) {
  const target = getEdgeContrastTarget(lighter);
  // Neutral edges are black on light parents and white on dark parents. The
  // stage keeps the fill channels and stores the lowest alpha that reaches the
  // target once the edge is painted over a backdrop with this sRGB gray value.
  const encodedTarget = getEncodedSrgb(fn.min(target, 1));
  // Black scales the backdrop toward 0, and white moves it toward 1, so white
  // takes the same alpha from the distances to 1.
  const getNeutralAlpha = (encodedBackdrop: Value) => {
    const edgeTarget = lighter ? fn.sub(1, encodedTarget) : encodedTarget;
    const backdrop = lighter ? fn.sub(1, encodedBackdrop) : encodedBackdrop;
    return fn.clamp01(fn.sub(1, fn.div(edgeTarget, fn.max(backdrop, 1e-6))));
  };
  // A border paints over the fill. Black scales every channel by about the same
  // factor, so the gray equivalent of the clipped fill works. White moves each
  // encoded channel toward 1, so the darkest channel as the whole fill gives an
  // alpha that is never too low, but much higher than a saturated fill needs.
  // Decoding is convex, so a gray at the luminance-weighted mean of the encoded
  // channels is never lighter than the painted fill either. The floor takes the
  // lighter gray, which keeps a near-gray fill on the darkest channel. A ring
  // field keeps the darkest channel too: its fill term also covers part of the
  // gap that the ring term below leaves on a saturated parent.
  const fillBackdrop = lighter
    ? fn.max(
        getEncodedSrgb(
          fn.exp`min(${fn.join([packedRed, packedGreen, packedBlue])})`,
        ),
        fn.sub(
          fn.add(
            fn.mul(0.2126, getEncodedSrgb(fn.clamp01(packedRed))),
            fn.mul(0.7152, getEncodedSrgb(fn.clamp01(packedGreen))),
            fn.mul(0.0722, getEncodedSrgb(fn.clamp01(packedBlue))),
          ),
          WHITE_EDGE_BACKDROP_MARGIN,
          fn.exp`sign(${vars.frameRing})`,
        ),
      )
    : getEncodedSrgb(vars.packedClippedLuminance);
  // A ring paints outside the border box, over the parent layer. Only the
  // parent luminance is known here, so its gray equivalent stands in for it.
  // That holds for black rings and neutral parents, but a white ring on a
  // saturated dark parent can stay under the floor.
  const ringBackdrop = getEncodedSrgb(fn.sub(vars.packedFlaredReference, 0.05));
  const neutralAlpha = fn.max(
    getNeutralAlpha(fillBackdrop),
    fn.mul(fn.exp`sign(${vars.frameRing})`, getNeutralAlpha(ringBackdrop)),
  );
  // A colored edge is measured clipped to sRGB, as it paints. A color that
  // reaches the target there keeps its color.
  const clippedY = vars.packedClippedLuminance;
  const passes = fn.binary(
    lighter ? fn.sub(clippedY, target) : fn.sub(target, clippedY),
  );
  // Colored edges keep their LCH chroma and hue, and their lightness moves to
  // the target.
  const targetL = getContrastTargetLchLightness(target);
  const movedL = lighter ? fn.max(l, targetL) : fn.min(l, targetL);
  // The final stage packs the color again, keeps a color that passes, and moves
  // the clipped color to the target. A nested color computes scale or tint once
  // in its alpha so the three channels don't repeat clippedY and target.
  const repack = gateColoredEdge(vars.edgeContrastColoredRepack);
  const movement = lighter
    ? getContrastFloorTint(target, clippedY)
    : getContrastFloorScale(target, clippedY);
  const unpacked = fn.exp`color(from ${repack} srgb-linear ${packedRed} ${packedGreen} ${packedBlue} / ${movement})`;
  const moved = fn.binary(lighter ? alpha : fn.sub(1, alpha));
  const getChannel = (channel: Value) =>
    getContrastFloorChannel({
      channel,
      kept: fn.sub(1, moved),
      scale: lighter ? 1 : alpha,
      tint: lighter ? alpha : 0,
    });
  const coloredFloor = fn.exp`color(from ${unpacked} srgb-linear ${getChannel(r)} ${getChannel(g)} ${getChannel(b)} / 1)`;
  return [
    set(
      vars.edgeContrastNeutral,
      fn.exp`color(from ${vars.edgeContrastNeutralPack} srgb-linear ${packedRed} ${packedGreen} ${packedBlue} / ${neutralAlpha})`,
    ),
    // The default push makes the edge black or white, but its chroma would
    // tint that white and lower its luminance below the alpha computed above.
    // Chroma fades only near black and white, so a raw or partly pushed edge
    // keeps its color.
    set(
      vars.edgeFloorNeutral,
      fn.oklch(vars.edgeContrastNeutralEdge, {
        c: fn.min(c, fn.mul(4, l, fn.sub(1, l))),
      }),
    ),
    set(
      vars.edgeContrastColored,
      getContrastStage(gateColoredEdge(vars.edgeContrastColoredPack), passes),
    ),
    set(
      vars.edgeContrastColoredMoved,
      getContrastMovedColor(gateColoredEdge(vars.edgeContrastColored), movedL),
    ),
    set(vars.edgeFloorColored, coloredFloor),
  ];
}

/**
 * Moves a floored layer lightness that is inside the forbidden interval to the
 * boundary in the direction of ak-layer-contrast. The closer boundary that the
 * state stage would pick can be the one toward the parent layer.
 */
function getLayerContrastSafeLightness(
  currentLightness: Value,
  boundary?: Value,
) {
  const lowerBoundary = forbiddenLa;
  const upperBoundary = forbiddenLb;
  const forbiddenRangeMask = fn.binary(
    fn.sub(
      fn.min(
        fn.sub(currentLightness, lowerBoundary),
        fn.sub(upperBoundary, currentLightness),
      ),
      LAYER_CONTRAST_FORBIDDEN_MARGIN,
    ),
  );
  const forbiddenBoundary =
    boundary ??
    fn.add(
      lowerBoundary,
      fn.mul(
        fn.relu(vars.layerContrastDirection),
        fn.sub(upperBoundary, lowerBoundary),
      ),
    );
  return fn.add(
    currentLightness,
    fn.mul(forbiddenRangeMask, fn.sub(forbiddenBoundary, currentLightness)),
  );
}

/**
 * Returns the directional floor expressions for one ak-layer-contrast
 * direction, used by the if() fast path so each element evaluates only its
 * active branch.
 */
function getLayerContrastFloorBranch(lighter: boolean) {
  const push = getPushValue(inputs.layerIdleContrastL);
  const targetParentL = fn.clamp01(
    lighter
      ? fn.add(vars.layerContrastParentL, push)
      : fn.sub(vars.layerContrastParentL, push),
  );
  const idle = fn.oklch(layerIdleFaded, {
    l: lighter ? fn.max(l, targetParentL) : fn.min(l, targetParentL),
  });
  const pack = getContrastPack(
    fn.oklch(idle, {
      l: getSafeLightness(l, forbiddenLa, forbiddenLb),
    }),
  );
  const target = fn.sub(
    lighter
      ? fn.mul(vars.packedFlaredReference, vars.layerContrastRatio)
      : fn.div(vars.packedFlaredReference, vars.layerContrastRatio),
    0.05,
  );
  const clippedY = vars.packedClippedLuminance;
  const passes = fn.sub(
    1,
    fn.binary(lighter ? fn.sub(target, clippedY) : fn.sub(clippedY, target)),
  );
  const colored = getContrastStage(vars.layerContrastPack, passes);
  const targetL = getContrastTargetLchLightness(target);
  const movedL = lighter ? fn.max(l, targetL) : fn.min(l, targetL);
  const movedColor = getContrastMovedColor(vars.layerContrastColored, movedL);
  const movement = lighter
    ? getContrastFloorTint(target, clippedY)
    : getContrastFloorScale(target, clippedY);
  const unpacked = fn.exp`color(from ${vars.layerContrastRepack} srgb-linear ${packedRed} ${packedGreen} ${packedBlue} / ${movement})`;
  const moved = fn.binary(lighter ? alpha : fn.sub(1, alpha));
  const getChannel = (channel: Value) =>
    getContrastFloorChannel({
      channel,
      kept: fn.sub(1, moved),
      scale: lighter ? 1 : alpha,
      tint: lighter ? alpha : 0,
    });
  const floor = fn.oklch(
    fn.exp`color(from ${unpacked} srgb-linear ${getChannel(r)} ${getChannel(g)} ${getChannel(b)} / 1)`,
    {
      l: getLayerContrastSafeLightness(l, lighter ? forbiddenLb : forbiddenLa),
    },
  );
  return { pack, colored, movedColor, floor };
}

/**
 * Returns the declarations of the layer contrast floor. It moves the idle color
 * like the colored edge floor, but in the direction of the ak-layer-contrast
 * shift instead of the parent scheme, so it also follows ak-outset.
 */
function getLayerContrastFloorDeclarations() {
  const direction = vars.layerContrastDirection;
  const target = getLayerContrastTarget();
  const clippedY = vars.packedClippedLuminance;
  // A color that reaches the target passes, and so does every color without a
  // parent layer, where the direction is 0.
  const passes = fn.sub(
    1,
    fn.binary(fn.mul(direction, fn.sub(target, clippedY))),
  );
  const movedL = getDirectionalLightness(
    l,
    getContrastTargetLchLightness(target),
    direction,
  );
  // Light parents darken the color by a scale, and dark parents tint it toward
  // white. A color that passes gets a scale of 1 and a tint of 0 either way.
  const darker = fn.relu(fn.neg(direction));
  const lighter = fn.relu(direction);
  // Each channel reads the same scale or tint, so a nested color computes the
  // one that the direction selects once, in its alpha. `darker` and `lighter`
  // are each 0 or 1, so the channels below get the scale and tint back from it.
  const movement = fn.add(
    fn.mul(darker, getContrastFloorScale(target, clippedY)),
    fn.mul(lighter, getContrastFloorTint(target, clippedY)),
  );
  const unpacked = fn.exp`color(from ${vars.layerContrastRepack} srgb-linear ${packedRed} ${packedGreen} ${packedBlue} / ${movement})`;
  // Only a color that passes keeps the part that sRGB clips. A moved color is
  // already in sRGB, and the packing adds float noise outside of it. A color
  // passes when its scale is 1 and its tint is 0.
  const moved = fn.binary(
    fn.add(fn.mul(darker, fn.sub(1, alpha)), fn.mul(lighter, alpha)),
  );
  const getChannel = (channel: Value) =>
    getContrastFloorChannel({
      channel,
      kept: fn.sub(1, moved),
      scale: fn.add(fn.mul(darker, alpha), fn.sub(1, darker)),
      tint: fn.mul(lighter, alpha),
    });
  const darkerBranch = getLayerContrastFloorBranch(false);
  const lighterBranch = getLayerContrastFloorBranch(true);
  const isDarker = fn.style(direction, -1);
  const isLighter = fn.style(direction, 1);
  const noParentFloor = fn.oklch(layerContrastIdle, {
    l: getSafeLightness(l, forbiddenLa, forbiddenLb),
  });
  return [
    set(vars.contrastReference, contrastReference),
    set(
      vars.layerContrastRatio,
      fn.if(
        [
          [
            fn.style(inputs.layerIdleContrastL, LAYER_CONTRAST_RATIO_STEP),
            getContrastFloorRatio(LAYER_CONTRAST_RATIO_BASE),
          ],
        ],
        layerContrastRatio,
      ),
    ),
    set(
      vars.layerContrastPack,
      fn.if(
        [
          [isDarker, darkerBranch.pack],
          [isLighter, lighterBranch.pack],
        ],
        "transparent",
      ),
    ),
    set(
      vars.layerContrastColored,
      fn.if(
        [
          [isDarker, darkerBranch.colored],
          [isLighter, lighterBranch.colored],
        ],
        "transparent",
      ),
    ),
    set(
      vars.layerContrastMoved,
      fn.if(
        [
          [isDarker, darkerBranch.movedColor],
          [isLighter, lighterBranch.movedColor],
        ],
        "transparent",
      ),
    ),
    set(
      vars.layerContrastRepack,
      fn.if(
        [[fn.style(direction, 0), "transparent"]],
        getContrastPack(vars.layerContrastMoved),
      ),
    ),
    set(
      vars.layerIdleFloor,
      fn.if(
        [
          [isDarker, darkerBranch.floor],
          [isLighter, lighterBranch.floor],
        ],
        noParentFloor,
      ),
    ),
    at.supports.not(
      IF_SUPPORTS_CONDITION,
      set(vars.layerContrastRatio, layerContrastRatio),
      // The floor measures the idle color after the state stage would move it
      // out of the forbidden interval, as it paints without a state utility.
      set(vars.layerContrastPack, getContrastPack(noParentFloor)),
      set(
        vars.layerContrastColored,
        getContrastStage(vars.layerContrastPack, passes),
      ),
      set(
        vars.layerContrastMoved,
        getContrastMovedColor(vars.layerContrastColored, movedL),
      ),
      set(vars.layerContrastRepack, getContrastPack(vars.layerContrastMoved)),
      set(
        vars.layerIdleFloor,
        fn.oklch(
          fn.exp`color(from ${unpacked} srgb-linear ${getChannel(r)} ${getChannel(g)} ${getChannel(b)} / 1)`,
          { l: getLayerContrastSafeLightness(l) },
        ),
      ),
    ),
  ];
}

/**
 * Formats a coefficient with the 6 significant digits that the production build
 * keeps, without an exponent.
 */
function formatSignificant(value: number) {
  return Number(value.toPrecision(6))
    .toFixed(12)
    .replace(/\.?0+$/, "");
}

/**
 * Returns the band level of the lightness. Collapsing the continuous layer
 * scale into five semantic buckets lets variants target broad tonal ranges
 * instead of exact lightness values. Each band boundary that the lightness
 * reaches adds one step to the dark-high level.
 *
 * The level is the floor of the largest of three lines, in level steps. Each
 * line joins two adjacent boundaries at their levels, and the slopes grow, so
 * the largest line reaches each level at its boundary. This costs fewer
 * operations than a mask for each boundary, and each operation adds to the
 * style cost of every layer. The oklch() lightness clamps the levels below the
 * first boundary and above the last one.
 */
function getLayerBandLightness() {
  const boundaries = [DARK_HIGH_MAX_L, LA_BASE, LB_BASE, LIGHT_LOW_MAX_L];
  if (BAND_LEVEL_DARK_HIGH !== 0 || BAND_LEVEL_LIGHT_HIGH !== 1) {
    throw new Error("The band levels must span the oklch() lightness range.");
  }
  // A layer lightness reaches the formula with 6 decimals, so the lightness
  // just below a boundary is one millionth lower. Each line clears the levels
  // by a margin far above the float32 error of the channel math.
  const lightnessStep = 1e-6;
  const margin = 1e-7;
  const lines: Value[] = [];
  let previousSlope = 0;
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (start == null || end == null) continue;
    const startLevel = (i + 1) * BAND_LEVEL_STEP;
    const endLevel = startLevel + BAND_LEVEL_STEP;
    const slope = Number((BAND_LEVEL_STEP / (end - start)).toPrecision(6));
    if (slope <= previousSlope) {
      throw new Error("The band boundaries must get closer toward light.");
    }
    previousSlope = slope;
    // The line must reach the level at its start boundary, and stay below the
    // level of each boundary just before it. The last line must also reach the
    // level at its end boundary.
    const isLast = i === boundaries.length - 2;
    const minIntercept = Math.max(
      startLevel + margin - slope * start,
      isLast ? endLevel + margin - slope * end : -Infinity,
    );
    const maxIntercept = Math.min(
      startLevel - margin - slope * (start - lightnessStep),
      endLevel - margin - slope * (end - lightnessStep),
    );
    const intercept = Number(
      ((minIntercept + maxIntercept) / 2).toPrecision(6),
    );
    if (intercept < minIntercept || intercept > maxIntercept) {
      throw new Error("A band line can't keep its margins after rounding.");
    }
    const term = fn.mul(l, formatSignificant(slope));
    lines.push(
      intercept < 0
        ? fn.sub(term, formatSignificant(-intercept))
        : fn.add(term, formatSignificant(intercept)),
    );
  }
  return fn.round("down", fn.max(...lines), BAND_LEVEL_STEP);
}

const layerBandLightness = getLayerBandLightness();

/**
 * Returns the band that the band variants match for a layer color.
 */
function getLayerBand(layerColor: VarProperty) {
  return fn.oklch(layerColor, { l: layerBandLightness, c: 0, h: 0 });
}

/**
 * Returns the gray with the quantized lightness of a layer color, which the
 * lightness steps query.
 */
function getQuantizedLayerL(layerColor: VarProperty) {
  return fn.oklch(layerColor, {
    l: fn.round(l, QUANTIZED_LIGHTNESS_INTERVAL),
    c: 0,
    h: 0,
  });
}

/**
 * Returns the scheme that the light and dark variants match for a layer color:
 * black for a light layer and white for a dark one.
 */
function getLayerScheme(layerColor: VarProperty) {
  return fn.oklch(layerColor, { l: vars.textForegroundContrastL, c: 0, h: 0 });
}

function getInkText(lightness: Value, minimumAlphaBase: Value) {
  const minimumAlpha = fn.add(
    fn.mul(minimumAlphaBase, vars.textContrastScale),
    fn.mul(vars.contrastT, TEXT_CONTRAST_SCALE),
  );
  return fn.oklch(vars.layer, {
    l: lightness,
    c: 0,
    h: 0,
    a: fn.max(minimumAlpha, inputs.textA),
  });
}

// The text color of a layer and of `ink-*`. The alpha input inherits, so a
// nested layer keeps the ink of the element around it and only clamps it to its
// own floor; `ink-100` on the nested layer restores full strength.
const inkText = getInkText(vars.textForegroundContrastL, vars.textMinAlphaBase);
const inkTextLight = getInkText(0, vars.textMinAlphaOnLightLayer);
const inkTextDark = getInkText(1, vars.textMinAlphaOnDarkLayer);
const inkTextLightCondition = `${fn.style(vars.layerScheme, "oklch(0 0 0)")} and (${fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_LIGHT_HIGH }))} or ${fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_LIGHT_LOW }))})`;
const inkTextDarkCondition = fn.style(vars.layerScheme, "oklch(1 0 0)");
// Splits ink into light and dark branches where if() works so elements skip the
// cyan foreground check and the unused side's alpha curve. Vivid cyan layers
// and elements outside any layer fall through to inkText.
const inkTextDimmedIf = fn.if(
  [
    [inkTextLightCondition, inkTextLight],
    [inkTextDarkCondition, inkTextDark],
  ],
  inkText,
);

/**
 * Computes the lightness, scheme, and band of the surface around a layer from
 * the parent color of the layer. The elements inside the layer read them
 * through ak-outset and its variants.
 */
function getOuterLayerDeclarations(
  getVar: (property: VarProperty) => VarProperty,
  getValue: (value: string) => string = (value) => value,
) {
  const outerLayer = vars.layerParent;
  return [
    set(getVar(vars.layerLContext), getValue(getQuantizedLayerL(outerLayer))),
    set(getVar(vars.layerSchemeContext), getValue(getLayerScheme(outerLayer))),
    set(getVar(vars.layerBandContext), getValue(getLayerBand(outerLayer))),
    at.supports.not(
      IF_SUPPORTS_CONDITION,
      set(getVar(vars.layerTextLContext), getValue(getLayerTextL(outerLayer))),
    ),
  ];
}

// The base utilities, `ak-layer`, `ak-frame`, `ak-frame-backdrop`, and the
// standard declarations of `ak-frame-cover`, set the final properties of an
// element, such as its padding and colors. Tailwind sorts a utility by its
// properties, so a larger utility on the same element can come before a base
// utility and lose to it. `base()` puts them in a lower layer instead. The
// modifier utilities stay out of it, so they still replace other normal
// declarations, and so does `ak-text`, which must still win over `ak-ink-*`.
// `base()` describes the reverse order of important declarations.
utility(
  "layer",
  base(
    // Keep all unconditional declarations contiguous so Tailwind emits one
    // `.ak-layer` rule rather than splitting around `@supports`/`@container`.
    set.color(vars.text),
    set.borderColor(vars.edge),
    set.backgroundColor(vars.layer),
    set(vars.layerFlag, fn.var(vars.layerCanvasFlag, 1)),
    set(vars.layerParent, vars.layerParentValue),
    at.apply`ring-[color:${vars.edge}]`,
    // Set contrastT explicitly so references inside this body resolve to the
    // cached value instead of re-evaluating var(--contrast) / contrast-scale.
    set(vars.contrastT, fn.mul(globalContrastT, disabledVars.contrastScale)),
    // A bare nested layer inherits its colors and default edge instead of
    // computing them. See layerComputeGate.
    set(vars.layerContextComputeFlag, layerContextComputeFlagIf),
    set(vars.layerContrastOn, layerContrastOnIf),
    set(
      forbiddenLa,
      fn.exp`${vars.layerContrastOn} ${forbiddenLaWithContrast}`,
    ),
    set(
      forbiddenLb,
      fn.exp`${vars.layerContrastOn} ${forbiddenLbWithContrast}`,
    ),
    set(vars.layerIdle, fn.exp`${vars.layerContrastOn} ${layerIdle}`),
    set(vars.layer, gateLayerValue(layer)),
    set(vars.text, vars.layerScheme),
    // ak-edge-contrast sets edgeFloor and non-default edge utilities set
    // edgeFull; other layers evaluate only edgeDefault, and bare nested layers
    // with matching contrast/edge context inherit --ak-edge from their parent.
    set(
      vars.edge,
      gateEdgeValue(fn.var(vars.edgeFloor, vars.edgeFull, edgeDefault)),
    ),
    set(vars.layerBand, gateLayerValue(getLayerBand(vars.layer))),
    set(vars.layerScheme, gateLayerValue(getLayerScheme(vars.layer))),
    set(vars.layerL, gateLayerValue(getQuantizedLayerL(vars.layer))),
    // Fallbacks for browsers without if(), grouped in one @supports not block.
    at.supports.not(
      IF_SUPPORTS_CONDITION,
      set(vars.layerContextComputeFlag, ""),
      set(vars.layerContrastOn, ""),
      set(vars.layerTextL, gateLayerValue(getLayerTextL(vars.layer))),
    ),
    // The ink amount inherits, so a layer under dimmed text dims its own text
    // with the floor of its own color. The formula costs a relative color per
    // layer, so it runs only where the inherited amount is below 1. The amount
    // is a typed number, so `ink-100` and an untouched amount both read as 1
    // and keep the scheme color computed above.
    at.container.not(
      fn.style(inputs.textA, 1),
      set(vars.text, inkTextDimmedIf),
      at.supports.not(IF_SUPPORTS_CONDITION, set(vars.text, inkText)),
    ),
    at.variant(light, set(vars.edgePushDirection, -1)),
    at.variant(dark, set(vars.edgePushDirection, 1)),
    // Top-level layers always apply the contrast bias. A nested layer applies
    // it only when a modifier changes its color.
    at.container(
      layerContext.provided,
      set(vars.layerContrastBiasMask, vars.layerModified),
    ),
    // The color around the outermost layers is the canvas. They have no layer
    // to inherit its lightness, scheme, and band from, so they compute them.
    at.container.not(
      layerContext.provided,
      ...getOuterLayerDeclarations(layerContext.outermost),
    ),
    layerContext(({ provide, inherit }) => [
      set(provide(vars.layerParentContext), vars.layer),
      set(provide(vars.layerContrastContext), layerChildContrastSignature),
      set(vars.layerParentContrast, inherit(vars.layerContrastContext)),
      set(
        vars.layerParentValue,
        // The fallback computes the canvas in the color scheme of an outermost
        // layer. The initial value uses the color scheme of the page.
        fn.exp`${fn.var(vars.outsetParentGate, "")} ${inherit(vars.layerParentContext, "canvas")}`,
      ),
      set(provide(vars.layerLContext), vars.layerL),
      set(provide(vars.layerSchemeContext), vars.layerScheme),
      set(provide(vars.layerBandContext), vars.layerBand),
      at.supports.not(
        IF_SUPPORTS_CONDITION,
        set(provide(vars.layerTextLContext), vars.layerTextL),
      ),
    ]),
  ),
);

// Paints the layer color only while the modified flag is set, so a control that
// opens a layer just to give its children a color context stays see-through at
// rest. Nearly every other `layer-*` and `state-*` utility sets that flag;
// UNMODIFIED_LAYER_UTILITIES lists the ones that must not, this utility
// included. A joined frame with an edge also needs this surface paint beneath
// its border or ring.
utility(
  "layer-transparent",
  set.backgroundColor(
    fn.oklch(vars.layer, {
      a: fn.max(vars.layerModified, inputs.frameJoinFill),
    }),
  ),
);

function getLayerOffsetDeclarations(arbitraryPattern = "[*]") {
  const bareValue = getBarePercentTokenValue();
  const arbitraryValue = fn.value(arbitraryPattern);
  // Each declaration holds the utility token, in the amount or in a fallback
  // that never applies, so it only applies to matching tokens.
  const getDeclarations = (token: string, amount = token) => {
    const delta = fn.mul(amount, vars.lightnessOffsetDirection);
    const offsetNextGeneral = fn.oklch(layerIdleMixed, {
      a: getLimitedLayerL(delta),
    });
    const offsetLGeneral = getLayerOffsetL(alpha, amount);
    const fastLightColor = fn.oklch(vars.layerParent, {
      l: fn.sub(l, fn.var(inputs.layerIdleLOffsetAmount, token)),
      a: 1,
    });
    const fastDarkColor = fn.oklch(vars.layerParent, {
      l: fn.add(
        fn.max(l, LAYER_L_FLOOR),
        fn.var(inputs.layerIdleLOffsetAmount, token),
      ),
      a: 1,
    });
    // Zero-offset matches both an explicit numeric 0 and an unset custom
    // property, while leaving arbitrary relative-channel expressions like
    // `ak-layer-[calc(l+0.1)]` on the general path.
    const isZeroOffset = fn.style(inputs.layerIdleLOffsetAmount, 0);
    // Mode encoding into one registered <number> so downstream if() checks
    // evaluate 1-3 style() queries instead of repeating every condition:
    //   -1 = fast light (already safe), 1 = fast dark (already safe),
    //    2 = zero skip (already safe), 12 = zero skip (not proven safe), 0 =
    //    general path, including every push or bound.
    const zeroModeValue = fn.add(
      2,
      fn.mul(
        fn.binary(
          fn.add(
            vars.layerOffsetCustom,
            fn.mul(vars.contrastT, 1e6),
            fn.sub(1, fn.abs(vars.layerParentDirection)),
          ),
        ),
        10,
      ),
    );
    const nonZeroModeValue = fn.mul(
      fn.binary(fn.sub(1, vars.layerOffsetCustom, fn.mul(vars.contrastT, 1e6))),
      fn.binary(
        fn.min(
          fn.sub(fn.var(inputs.layerIdleLOffsetAmount, token), 0.001),
          fn.sub(vars.layerParentSafeMax, inputs.layerIdleLOffsetAmount),
        ),
      ),
      vars.layerParentDirection,
    );
    const modeSkipStage = `${fn.style(vars.layerIdleOffsetMode, 2)} or ${fn.style(vars.layerIdleOffsetMode, 12)}`;
    const modeAlreadySafe = `${fn.style(vars.layerAfterOffsetMod, 0)} and (${fn.style(vars.layerIdleOffsetMode, -1)} or ${fn.style(vars.layerIdleOffsetMode, 1)} or ${fn.style(vars.layerIdleOffsetMode, 2)})`;
    const offsetFallbackValue = fn.oklch(
      fn.var(vars.layerIdlePushNext, offsetNextGeneral),
      {
        l: fn.var(vars.layerIdlePushResolvedL, offsetLGeneral),
        a: 1,
      },
    );
    return [
      set(inputs.layerIdleLOffset, delta),
      set(inputs.layerIdleLOffsetAmount, amount),
      set(
        vars.layerIdleOffsetMode,
        fn.var(
          vars.layerOffsetFullMode,
          fn.if([[isZeroOffset, zeroModeValue]], nonZeroModeValue),
        ),
      ),
      set(
        vars.layerIdleOffsetValue,
        fn.if(
          [
            [fn.style(vars.layerIdleOffsetMode, -1), fastLightColor],
            [fn.style(vars.layerIdleOffsetMode, 1), fastDarkColor],
            [modeSkipStage, "canvas"],
          ],
          offsetFallbackValue,
        ),
      ),
      set(
        vars.layerIdleOffset,
        fn.if(
          [[modeSkipStage, fn.exp`${fn.var(vars.unset)} ${token}`]],
          fn.var(vars.layerIdleOffsetValue, token),
        ),
      ),
      set(
        vars.layerOffsetFinalL,
        fn.if([[modeAlreadySafe, l]], fn.exp`${fn.var(vars.unset)} ${token}`),
      ),
      // Publish parent direction and safe max offset only on offset utilities
      // (token-gated via registered numeric constants so color tokens omit
      // these rules and non-offset layers pay zero @container matching).
      at.container(
        `${fn.style(vars.layerScheme, "oklch(0 0 0)")} and ${fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_LIGHT_HIGH }))}`,
        set(vars.layerParentDirection, fn.var(vars.constNumberNegOne, token)),
        set(vars.layerParentSafeMax, fn.var(vars.constSafeLightHigh, token)),
      ),
      at.container(
        `${fn.style(vars.layerScheme, "oklch(0 0 0)")} and ${fn.style(vars.layerL, fn.oklch({ l: 1 }))}`,
        set(vars.layerParentDirection, fn.var(vars.constNumberNegOne, token)),
        set(vars.layerParentSafeMax, fn.var(vars.constSafeLightMax, token)),
      ),
      at.container(
        `${fn.style(vars.layerScheme, "oklch(1 0 0)")} and ${fn.style(vars.layerBand, fn.oklch({ l: BAND_LEVEL_DARK_HIGH }))}`,
        set(vars.layerParentDirection, fn.var(vars.constNumberOne, token)),
        set(vars.layerParentSafeMax, fn.var(vars.constSafeDarkHigh, token)),
      ),
      at.supports.not(
        IF_SUPPORTS_CONDITION,
        // The next lightness goes in the alpha of the source of
        // layerIdleOffset, which the resolved lightness reads.
        set(vars.layerIdleOffsetNext, offsetNextGeneral),
        set(inputs.layerIdleLOffsetL, offsetLGeneral),
        set(
          vars.layerIdleOffsetValue,
          fn.oklch(fn.var(vars.layerIdlePushNext, vars.layerIdleOffsetNext), {
            l: fn.var(
              vars.layerIdlePushResolvedL,
              fn.var(inputs.layerIdleLOffsetL, token),
            ),
            a: 1,
          }),
        ),
        set(vars.layerIdleOffset, fn.var(vars.layerIdleOffsetValue, token)),
        // --_ak-lofl has `*` syntax, so it must be reset to IACVT where if() is
        // unsupported so the final stage falls back to getSafeLightness().
        set(vars.layerOffsetFinalL, fn.exp`${fn.var(vars.unset)} ${token}`),
      ),
    ];
  };
  return [
    ...getDeclarations(bareValue),
    // An unset custom property must count as a zero offset. Without the zero, it
    // makes the color stages invalid, and they take their registered initial
    // value, which paints the layer with the canvas color.
    // https://github.com/ariakit/ariakit/issues/8925
    set(inputs.layerIdleLOffsetRaw, arbitraryValue),
    set(
      inputs.layerIdleLOffsetOrZero,
      fn.var(
        inputs.layerIdleLOffsetRaw,
        fn.var(vars.constNumberZero, arbitraryValue),
      ),
    ),
    ...getDeclarations(
      arbitraryValue,
      fn.var(inputs.layerIdleLOffsetOrZero, arbitraryValue),
    ),
  ];
}

function getLayerIdleBaseForToken(
  channel: "c" | "h",
  input: VarProperty,
  value: string,
) {
  return [
    set(input, value),
    set(vars.layerOffsetCustom, fn.var(vars.constNumberOne, value)),
    set(
      vars.layerIdleBaseValue,
      fn.oklch(layerBaseColor, {
        ...idleLayerChannels,
        [channel]: fn.var(input, value),
      }),
    ),
    set(vars.layerIdleBase, fn.var(vars.layerIdleBaseValue, value)),
  ];
}

utility(
  "layer-*",
  ...getLayerIdleBaseForToken("c", inputs.layerC, fn.value(chroma)),
  ...getLayerIdleBaseForToken("h", inputs.layerH, fn.value(hue)),
  set(inputs.layerColor, fn.value(color, "[color]")),
  set(
    vars.layerOffsetCustom,
    fn.var(vars.constNumberOne, fn.value(color, "[color]")),
  ),
  getLayerOffsetDeclarations("[number]"),
);

utility("layer-offset-*", getLayerOffsetDeclarations());

utility("layer-color-*", set(inputs.layerColor, fn.value(color, "[*]")));

function getLayerMixDeclaration() {
  return withColorMixSupport(
    set(
      inputs.layerMix,
      fn.colorMix(
        inputs.layerMixMethod,
        inputs.layerMixColor,
        layerIdleAfterBase,
        inputs.layerMixAmount,
      ),
    ),
  );
}

utility("layer-mix", getLayerMixDeclaration());

utility(
  "layer-mix-*",
  set(inputs.layerMixAmount, fn.toPercent(getBareNumericTokenValue())),
  set(inputs.layerMixColor, fn.value(color, "[color]")),
  set(inputs.layerMixMethod, fn.value(mix)),
  set(inputs.layerMixAmount, fn.value("[percentage]")),
  getLayerMixDeclaration(),
);

utility("layer-mix-color-*", set(inputs.layerMixColor, fn.value(color, "[*]")));

utility(
  "layer-mix-amount-*",
  set(inputs.layerMixAmount, fn.toPercent(getBareNumericTokenValue())),
  set(inputs.layerMixAmount, fn.value("[*]")),
);

utility("layer-mix-method-*", set(inputs.layerMixMethod, fn.value(mix, "[*]")));

/**
 * Fades the color after the lightness offset, push, and bounds toward the
 * parent layer. An offset or push puts the color on the far side of the
 * forbidden range from the parent, so a fade that lands in the range leaves it
 * on that side, like ak-layer-push. The nearest boundary can be the lightness
 * of a mid-tone parent itself, which would hide the faded surface.
 */
function getLayerFadeDeclaration() {
  const faded = fn.colorMix(
    "oklab",
    fn.var(
      vars.layerIdleOffset,
      vars.layerIdleClamp,
      fn.oklch(layerIdleMixed, { a: 1 }),
    ),
    vars.layerParent,
    inputs.layerFadeAmount,
  );
  const moved = fn.max(
    vars.layerIdlePushEnabled,
    fn.binary(fn.abs(inputs.layerIdleLOffset)),
  );
  // The offset direction would read the lightness of the faded color here, so
  // take the side away from the parent from the parent's lightness instead,
  // with the same threshold as the push. ak-outset reads the outer layer.
  const awayFromParent = fn.clamp01(
    fn.var(vars.outsetDirection, vars.layerFadeDirection),
  );
  return [
    // The direction inherits, so reset it for a fade inside another fade. Then
    // only dark parents need a rule.
    set(vars.layerFadeDirection, -1),
    ...mapLayerLightnessSteps((_, isDark) =>
      isDark ? [set(vars.layerFadeDirection, 1)] : [],
    ),
    withColorMixSupport(
      set(
        inputs.layerFade,
        fn.oklch(faded, { l: getPushL(l, awayFromParent, moved) }),
      ),
    ),
  ];
}

utility(
  "layer-fade-*",
  set(inputs.layerFadeAmount, fn.toPercent(getBareNumericTokenValue())),
  set(inputs.layerFadeAmount, fn.value("[*]")),
  getLayerFadeDeclaration(),
);

const layerLighten = utility(
  "layer-lighten-*",
  getRawPercentDeclarations(inputs.layerIdleRelativeL),
);

utility("layer-darken-*", getNegatedDeclarations(layerLighten));

const stateLighten = utility(
  "state-lighten-*",
  getRawPercentDeclarations(inputs.layerRelativeL),
);

utility("state-darken-*", getNegatedDeclarations(stateLighten));

/**
 * Moves a hue toward a target by percentage on the shortest circular path.
 */
function getHueToward(current: Value, target: Value, amount: Value) {
  // Normalize to [-180, 180] so interpolation follows the shortest arc.
  const delta = fn.sub(fn.mod(fn.add(fn.sub(target, current), 540), 360), 180);
  const percent = fn.clamp01(amount);
  return fn.add(current, fn.mul(delta, percent));
}

utility(
  "layer-cool-*",
  set(inputs.layerH, getHueToward(h, vars.hueCool, getBarePercentTokenValue())),
  set(inputs.layerH, getHueToward(h, vars.hueCool, fn.value("[*]"))),
);

utility(
  "layer-warm-*",
  set(inputs.layerH, getHueToward(h, vars.hueWarm, getBarePercentTokenValue())),
  set(inputs.layerH, getHueToward(h, vars.hueWarm, fn.value("[*]"))),
);

utility(
  "layer-push-*",
  getRawPercentDeclarations(inputs.layerIdlePushL),
  set(vars.layerIdlePushEnabled, 1),
  set(vars.layerIdlePushValue, getPushValue(inputs.layerIdlePushL)),
  // The base lightness goes in the alpha of the source of layerIdleOffset, and
  // the pushed lightness reads it from there.
  set(
    vars.layerIdlePushNext,
    fn.oklch(layerIdleMixed, {
      a: getLimitedLayerL(
        fn.add(
          inputs.layerIdleLOffset,
          fn.mul(vars.layerIdlePushValue, vars.lightnessOffsetDirection),
        ),
      ),
    }),
  ),
  set(
    vars.layerIdlePushResolvedL,
    fn.add(getPushL(alpha, offsetDirectionToLight), layerIdleContrastBias),
  ),
);

// Shifts the idle color away from the parent layer, then keeps a minimum WCAG
// ratio against it: 3:1 at the default amount, raised by the contrast
// preference and lowered by ak-disabled. Only an idle color that is still short
// of the ratio moves, so state utilities still apply on top of it.
// https://github.com/ariakit/ariakit/issues/8080
utility(
  "layer-contrast",
  set(inputs.layerIdleContrastL, LAYER_CONTRAST_DEFAULT_AMOUNT),
  mapLayerLightnessSteps((parentL, isDark) => [
    set(
      vars.layerContrastDirection,
      fn.var(vars.outsetDirection, isDark ? 1 : -1),
    ),
    set(vars.layerContrastParentL, fn.var(vars.outsetParentL, parentL)),
  ]),
  // Browsers without color-mix() keep the shift without the floor.
  set(vars.layerIdleFloor, layerContrastIdle),
  withColorMixSupport(...getLayerContrastFloorDeclarations()),
);

utility(
  "layer-contrast-*",
  getRawPercentDeclarations(inputs.layerIdleContrastL),
);

function getLayerLightnessLimitDeclarations(bound: "min" | "max") {
  const input = bound === "min" ? inputs.layerLMin : inputs.layerLMax;
  const defaultLimit =
    bound === "min" ? vars.constNumberZero : vars.constNumberOne;
  const getDeclarations = (value: string) => {
    // The token only drops the clamp for the tokens that don't match. An unset
    // custom property makes the input missing, and the default then applies.
    const tokenInput = createVar(input.ident, fn.var(defaultLimit, value));
    const minL = bound === "min" ? tokenInput : inputs.layerLMin;
    const maxL = bound === "max" ? tokenInput : inputs.layerLMax;
    return [
      set(input, value),
      set(vars.layerOffsetCustom, fn.var(vars.constNumberOne, value)),
      set(vars.layerOffsetFullMode, fn.var(vars.constNumberZero, value)),
      set(vars.layerIdleClamp, getLayerIdleClamp(minL, maxL)),
    ];
  };
  return [
    ...getDeclarations(getBarePercentTokenValue()),
    ...getDeclarations(fn.value("[*]")),
  ];
}

utility(
  "layer-max-*",
  set(inputs.layerCMax, fn.value(chroma)),
  ...getLayerLightnessLimitDeclarations("max"),
  layerChromaTokenBoundDeclarations,
);

utility(
  "layer-min-*",
  set(inputs.layerCMin, fn.value(chroma)),
  ...getLayerLightnessLimitDeclarations("min"),
  layerChromaTokenBoundDeclarations,
);

utility("layer-max-l-*", getRawPercentDeclarations(inputs.layerLMax));

utility("layer-min-l-*", getRawPercentDeclarations(inputs.layerLMin));

utility(
  "layer-max-c-*",
  set(inputs.layerCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.layerCMax, CHROMA_TOKEN_OPTIONS),
  layerChromaBoundDeclarations,
);

utility(
  "layer-min-c-*",
  set(inputs.layerCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.layerCMin, CHROMA_TOKEN_OPTIONS),
  layerChromaBoundDeclarations,
);

const layerAutoSafeColor = fn.oklch(fn.var(vars.layerBase, layerIdleFinal), {
  l: getSafeLightness(l, forbiddenLa, forbiddenLb),
});

utility(
  "layer-max-c-auto",
  // Keep chroma near zero at lightness extremes. Pre-compute the safe color
  // once into layerAutoSafe so both the final lightness (layerFinalL: l) and
  // the auto chroma curve read the safe lightness without running
  // getSafeLightness() twice. When an offset utility already proved the color
  // safe (`--_ak-lofl: l`), skip layerAutoSafe completely with 1 style() check.
  // https://github.com/ariakit/ariakit/issues/8851
  set(
    vars.layerAutoSafeValue,
    fn.if(
      [[fn.style(vars.layerOffsetFinalL, l), "canvas"]],
      layerAutoSafeColor,
    ),
  ),
  set(
    vars.layerAutoSafe,
    fn.if(
      [[fn.style(vars.layerOffsetFinalL, l), vars.unset]],
      vars.layerAutoSafeValue,
    ),
  ),
  set(vars.layerFinalL, l),
  set(
    inputs.layerCMax,
    fn.min(fn.mul(AUTO_CHROMA_COEFFICIENT, l, fn.sub(1, l)), vars.chromaP3Max),
  ),
  at.supports.not(
    IF_SUPPORTS_CONDITION,
    set(vars.layerAutoSafeValue, layerAutoSafeColor),
    set(vars.layerAutoSafe, vars.layerAutoSafeValue),
  ),
);

const layerSaturate = utility(
  "layer-saturate-*",
  getRawPercentDeclarations(inputs.layerIdleRelativeC, CHROMA_TOKEN_OPTIONS),
);
utility("layer-desaturate-*", getNegatedDeclarations(layerSaturate));

utility(
  "layer-h-rotate-*",
  set(
    inputs.layerIdleRelativeH,
    getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS),
  ),
);

utility(
  "state-h-rotate-*",
  set(inputs.layerRelativeH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility("layer-l-*", getRawPercentDeclarations(inputs.layerL));

utility(
  "layer-c-*",
  set(inputs.layerC, fn.value(chroma)),
  getRawPercentDeclarations(inputs.layerC, CHROMA_TOKEN_OPTIONS),
);

utility(
  "layer-h-*",
  set(inputs.layerH, fn.value(hue)),
  set(inputs.layerH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

function getStateOffsetDeclarations() {
  const bareValue = getBarePercentTokenValue();
  const arbitraryValue = fn.value("[*]");
  // The amount holds the utility token, so each declaration only applies to
  // matching tokens.
  const getDeclarations = (amount: string) => [
    set(
      inputs.layerLOffsetDelta,
      fn.mul(amount, vars.lightnessOffsetDirection),
    ),
    set(inputs.layerLOffsetL, getLayerOffsetL(alpha, amount)),
  ];
  return [
    ...getDeclarations(bareValue),
    ...getDeclarations(arbitraryValue),
    set(vars.layerStateOffsetNextL, getLayerL(inputs.layerLOffsetDelta)),
    // An unset custom property makes both inputs above missing, and layerState
    // then keeps the color without the offset.
    // https://github.com/ariakit/ariakit/issues/8925
    set(vars.layerBaseValue, layerState),
    set(vars.layerBase, vars.layerBaseValue),
  ];
}

utility("state-*", getStateOffsetDeclarations());

utility("state-offset-*", getStateOffsetDeclarations());

const statePushDelta = fn.mul(
  vars.layerPushValue,
  vars.lightnessOffsetDirection,
);

utility(
  "state-push-*",
  getRawPercentDeclarations(inputs.layerPushL),
  set(vars.layerPushValue, getPushValue(inputs.layerPushL)),
  // The final stage reads the pushed lightness three times, so it reads it from
  // the alpha of its source. The pushed lightness reads the next lightness four
  // times, so a nested color computes that once in its own alpha. Keeping
  // layerAutoSafe/layerStateSafe as source preserves the pre-push safe
  // lightness in `l` for ak-layer-max-c-auto and moves forbidden idle colors
  // out of the forbidden range before pushing.
  set(
    vars.layerPushNext,
    fn.oklch(
      fn.oklch(fn.var(vars.layerAutoSafe, vars.layerBase, layerStateSafe), {
        a: getLayerL(statePushDelta),
      }),
      {
        a: getPushL(alpha, offsetDirectionToLight),
      },
    ),
  ),
  set(vars.layerPushFinalL, getSafeLightness(alpha, forbiddenLa, forbiddenLb)),
);

const stateSaturate = utility(
  "state-saturate-*",
  getRawPercentDeclarations(inputs.layerRelativeC, CHROMA_TOKEN_OPTIONS),
);

utility("state-desaturate-*", getNegatedDeclarations(stateSaturate));

function getEdgeFullForToken(
  channel: "color" | "c" | "h",
  input: VarProperty,
  value: string,
) {
  const baseColor =
    channel === "color" ? fn.var(inputs.edgeColor, value) : edgeBaseColor;
  return [
    set(input, value),
    set(
      vars.edgeFull,
      fn.oklch(baseColor, {
        ...edgeChannels,
        ...(channel === "c"
          ? {
              c: fn.clamp(
                inputs.edgeCMin,
                fn.var(input, value),
                inputs.edgeCMax,
              ),
            }
          : {}),
        ...(channel === "h" ? { h: fn.var(input, value) } : {}),
        a: edgeAlpha,
      }),
    ),
  ];
}

utility(
  "edge-*",
  // A number only sets the alpha, which the default edge reads, so only the
  // other values emit the full edge formula. Each full-edge declaration shares
  // its value token with its input so Tailwind emits them together.
  ...getEdgeFullForToken("c", inputs.edgeC, fn.value(chroma)),
  ...getEdgeFullForToken("h", inputs.edgeH, fn.value(hue)),
  ...getEdgeFullForToken("color", inputs.edgeColor, fn.value(color, "[color]")),
  set(inputs.edgeA, getBarePercentTokenValue()),
);

utility("edge-color-*", set(inputs.edgeColor, fn.value(color, "[*]")));

utility("edge-alpha-*", getRawPercentDeclarations(inputs.edgeA));

utility("edge-raw", set(inputs.edgeA, 1), set(inputs.edgePushL, 0));

utility(
  "edge-inherit",
  edgeContext.read(({ inherit }) => {
    const parentEdge = inherit(vars.layerEdgeContext, vars.layer);
    const parentEdgeSource = inherit(vars.layerEdgeSourceContext, 0);
    return [
      withColorMixSupport(
        set(
          inputs.edgeColor,
          fn.colorMix(
            "oklch",
            vars.layer,
            parentEdge,
            fn.mul(parentEdgeSource, "100%"),
          ),
        ),
      ),
      set(
        inputs.edgePushL,
        fn.sub(1, fn.mul(parentEdgeSource, fn.add1(edgeContrastValue))),
      ),
      set(
        inputs.edgeA,
        fn.add(
          0.1,
          fn.mul(parentEdgeSource, fn.sub(alpha, edgeContrastValue, 0.1)),
        ),
      ),
    ];
  }),
);

const edgeLighten = utility(
  "edge-lighten-*",
  getRawPercentDeclarations(inputs.edgeRelativeL),
);
utility("edge-darken-*", getNegatedDeclarations(edgeLighten));

utility(
  "edge-cool-*",
  set(inputs.edgeH, getHueToward(h, vars.hueCool, getBarePercentTokenValue())),
  set(inputs.edgeH, getHueToward(h, vars.hueCool, fn.value("[*]"))),
);

utility(
  "edge-warm-*",
  set(inputs.edgeH, getHueToward(h, vars.hueWarm, getBarePercentTokenValue())),
  set(inputs.edgeH, getHueToward(h, vars.hueWarm, fn.value("[*]"))),
);

utility("edge-push-*", getRawPercentDeclarations(inputs.edgePushL));

const edgeSaturate = utility(
  "edge-saturate-*",
  getRawPercentDeclarations(inputs.edgeRelativeC, CHROMA_TOKEN_OPTIONS),
);
utility("edge-desaturate-*", getNegatedDeclarations(edgeSaturate));

utility(
  "edge-h-rotate-*",
  set(inputs.edgeRelativeH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility("edge-l-*", getRawPercentDeclarations(inputs.edgeL));

utility(
  "edge-c-*",
  set(inputs.edgeC, fn.value(chroma)),
  getRawPercentDeclarations(inputs.edgeC, CHROMA_TOKEN_OPTIONS),
);

utility(
  "edge-h-*",
  set(inputs.edgeH, fn.value(hue)),
  set(inputs.edgeH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility(
  "edge-max-*",
  set(inputs.edgeCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.edgeLMax),
);

utility(
  "edge-min-*",
  set(inputs.edgeCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.edgeLMin),
);

utility("edge-max-l-*", getRawPercentDeclarations(inputs.edgeLMax));

utility("edge-min-l-*", getRawPercentDeclarations(inputs.edgeLMin));

utility(
  "edge-max-c-*",
  set(inputs.edgeCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.edgeCMax, CHROMA_TOKEN_OPTIONS),
);

utility(
  "edge-min-c-*",
  set(inputs.edgeCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.edgeCMin, CHROMA_TOKEN_OPTIONS),
);

// Keeps the edge at 3:1 or more against the parent layer, raised by the
// contrast preference and lowered by ak-disabled. A neutral edge raises its
// alpha over the fill; an edge with a color becomes solid and moves its
// lightness toward the floor.
// https://github.com/ariakit/ariakit/issues/8050
utility(
  "edge-contrast",
  withColorMixSupport(
    set(vars.edgeContrastRatio, edgeContrastRatio),
    set(vars.contrastReference, contrastReference),
    set(vars.edgeContrastNeutralPack, getContrastPack(vars.layer)),
    // The neutral edge from the fill channels, with the requested alpha raised
    // to the floor alpha that the scheme branch stores in the stage below.
    set(
      vars.edgeContrastNeutralEdge,
      fn.oklch(vars.edgeContrastNeutral, {
        ...edgeChannels,
        a: fn.max(edgeAlpha, alpha),
      }),
    ),
    set(
      vars.edgeContrastColoredPack,
      getContrastPack(getEdgeColor(fn.var(inputs.edgeColor))),
    ),
    set(
      vars.edgeContrastColoredRepack,
      getContrastPack(gateColoredEdge(vars.edgeContrastColoredMoved)),
    ),
    set(vars.edgeFloor, fn.var(vars.edgeFloorColored, vars.edgeFloorNeutral)),
    // The parent scheme decides the direction, as it does for the regular edge
    // push. Each branch holds only its own formulas, which keeps the
    // per-element parsing cost low. A layer without a parent scheme keeps its
    // regular edge.
    at.variant(light, ...getEdgeContrastDeclarations(false)),
    at.variant(dark, ...getEdgeContrastDeclarations(true)),
  ),
);

const textBaseColor = fn.var(inputs.textColor, vars.layer);

// Absolute text channel utilities override the relative offsets; otherwise the
// offsets are applied on top of the current layer channels.
const textAdjustedLightness = fn.var(
  inputs.textL,
  fn.add(l, inputs.textRelativeL),
);
const textAdjustedChroma = fn.var(
  inputs.textC,
  fn.add(c, inputs.textRelativeC),
);
const textAdjustedHue = fn.var(inputs.textH, fn.add(h, inputs.textRelativeH));
// ak-outset replaces the parent layer's text step values with the outer
// layer's. Reading them here keeps the step tables free of the override.
const textDirection = fn.var(
  vars.outsetTextDirection,
  vars.textContrastDirection,
);
const textParentL = fn.var(vars.outsetTextParentL, vars.textParentL);
const textAccessibleL = fn.var(
  vars.outsetTextAccessibleL,
  vars.textAccessibleL,
);
const textChromaCap = fn.var(vars.outsetTextChromaCap, vars.textChromaCap);

const textPushedLightness = fn.add(
  textAdjustedLightness,
  fn.mul(inputs.textPushL, textDirection),
);

const textColorAdjusted = fn.oklch(textBaseColor, {
  l: fn.clamp(inputs.textLMin, textPushedLightness, inputs.textLMax),
  c: fn.clamp(inputs.textCMin, textAdjustedChroma, inputs.textCMax),
  h: textAdjustedHue,
});

function getTextAccessibleLightness() {
  const scaledAccessibleLightness = fn.add(
    textParentL,
    fn.mul(fn.sub(textAccessibleL, textParentL), vars.textContrastScale),
  );
  const contrastShift = fn.mul(
    vars.contrastT,
    TEXT_CONTRAST_SCALE,
    LCH_LIGHTNESS_MAX,
    textDirection,
  );
  return fn.clamp(
    0,
    fn.add(scaledAccessibleLightness, contrastShift),
    LCH_LIGHTNESS_MAX,
  );
}

function getTextDirectional() {
  const textAccessibleLightness = getTextAccessibleLightness();
  const textDirectedLightness = getDirectionalLightness(
    l,
    textAccessibleLightness,
    textDirection,
  );
  return fn.lch(textColorAdjusted, {
    l: textDirectedLightness,
    c: fn.min(c, textChromaCap),
  });
}

const textLightnessSteps = getTextLightnessSteps();

/**
 * Returns the parent lightness that splits the text steps by contrast
 * direction. The if() path of ak-text derives the direction from the parent
 * lightness of the step instead of resolving a chain of its own. The threshold
 * is halfway between the two groups, so float noise in the unpacked value can't
 * cross it.
 */
function getTextDirectionThresholdL() {
  const getParentLs = (direction: number) =>
    textLightnessSteps
      .filter((step) => step.contrastDirection === direction)
      .map((step) => step.parentL);
  const darkParentL = Math.max(...getParentLs(1));
  const lightParentL = Math.min(...getParentLs(-1));
  if (darkParentL >= lightParentL) {
    throw new Error(
      "The parent lightness of the text steps doesn't split them by contrast direction.",
    );
  }
  return roundToDecimals((darkParentL + lightParentL) / 2, 4);
}

const TEXT_DIRECTION_THRESHOLD_L = getTextDirectionThresholdL();

/**
 * Orders the text steps from both ends of the lightness range toward its
 * middle, light before dark at the same distance. An if() chain stops at the
 * first condition that matches, and each style() test costs about as much as a
 * small relative color, so the light and dark surfaces of most interfaces match
 * after a few tests instead of after most of the table. The conditions compare
 * exact values, so their order doesn't change the result.
 */
function getTextStepsByLikelihood() {
  const middle = LCH_LIGHTNESS_MAX / 2;
  const getDistance = (step: TextLightnessStep) =>
    Math.abs(step.parentLightness - middle);
  return textLightnessSteps.toSorted(
    (a, b) =>
      getDistance(b) - getDistance(a) || b.parentLightness - a.parentLightness,
  );
}

const textStepsByLikelihood = getTextStepsByLikelihood();

/**
 * Resolves a per-step text value as a single if() chain over the parent layer's
 * quantized text lightness. The else value must match the variable's registered
 * initial so unmatched contexts keep today's behavior.
 */
function getTextStepIf(
  getStepValue: (step: TextLightnessStep) => Value,
  elseValue: Value,
) {
  return fn.if(
    textStepsByLikelihood.map((step): [string, Value] => [
      fn.style(vars.layerTextLContext, fn.lch({ l: step.parentLightness })),
      getStepValue(step),
    ]),
    elseValue,
  );
}

utility(
  "text",
  set.backgroundColor(fn.important("transparent")),
  set.color(vars.text),
  // Layers and outlines set layerL everywhere and layerTextL only where if()
  // doesn't work, so layerL tells whether either one is around.
  at.container(fn.style(vars.layerL), set.color(getTextDirectional())),
  // Each emitted rule is selector-matched per element, which gets expensive
  // under child variants like `*:ak-text` whose rules land in the universal
  // bucket. Where if() is available, deliver the whole quantized table as one
  // if() chain instead of one rule per step. The parity vars carry the parent
  // layer's color, so values match the container query fallback even when the
  // same element is also a layer.
  at.supports(
    IF_SUPPORTS_CONDITION,
    // The chain is the largest part of each compiled variant. The parity rules
    // only point one name at the parent's text lightness, so the chain is
    // written once instead of once per parity. ak-outset gives the color of
    // the layer around the parent layer instead.
    ...layerContext.read(({ parityVar }) => [
      set(
        vars.layerTextLContext,
        getLayerTextL(
          fn.var(vars.outsetTextLayer, parityVar(vars.layerParentContext)),
        ),
      ),
    ]),
    // Each style() test of a chain costs about as much as a small relative
    // color, so the four values come from one chain.
    set(
      vars.textStepValues,
      getTextStepIf(getTextStepValues, vars.textStepValues.initial ?? ""),
    ),
    set(
      vars.textParentL,
      fn.add(fn.exp`min(${vars.textStepValues})`, TEXT_STEP_VALUES_OFFSET),
    ),
    set(vars.textAccessibleL, fn.exp`clamp(${vars.textStepValues})`),
    set(
      vars.textChromaCap,
      fn.sub(fn.exp`max(${vars.textStepValues})`, TEXT_STEP_VALUES_OFFSET),
    ),
    set(
      vars.textContrastDirection,
      fn.sub(
        1,
        fn.mul(
          2,
          fn.binary(fn.sub(vars.textParentL, TEXT_DIRECTION_THRESHOLD_L)),
        ),
      ),
    ),
  ),
  at.supports.not(
    IF_SUPPORTS_CONDITION,
    ...textLightnessSteps.map((step) =>
      at.container(
        fn.style(vars.layerTextL, fn.lch({ l: step.parentLightness })),
        set(vars.textContrastDirection, step.contrastDirection),
        set(vars.textParentL, step.parentL),
        set(vars.textAccessibleL, step.accessibleL),
        set(vars.textChromaCap, step.chromaCap),
      ),
    ),
  ),
);

// Reads the layer that holds the parent layer wherever ak-layer, ak-text,
// ak-outline, and ak-layer-contrast would read the parent layer. It suits an
// element painted on that outer surface, such as a bar drawn outside its
// control. The parent keeps the outer layer's values on the parity that it does
// not provide, and its own parent color is the color of that layer.
utility(
  "outset",
  at.container(
    isLayer,
    set(vars.outsetParentGate, "none"),
    // An element that is not a layer inherits this color from its parent layer.
    // Where if() works, ak-text computes its text step from it.
    set(vars.outsetTextLayer, vars.layerParent),
    ...layerContext.readNested(({ parityVar, opposite }) => [
      // A layer keeps the values around it on the parity of its parent. On
      // other elements, the gate makes these values invalid, so they inherit
      // the ones of the parent layer, which the elements inside them read.
      ...getOuterLayerDeclarations(parityVar, gateLayerValue),
      ...mapLightnessSteps(
        (parentLightness) =>
          fn.style(
            opposite(vars.layerLContext),
            fn.oklch({ l: parentLightness }),
          ),
        (parentL, isDark) => [
          set(vars.outsetDirection, isDark ? 1 : -1),
          set(vars.outsetParentL, parentL),
        ],
      ),
      at.supports.not(
        IF_SUPPORTS_CONDITION,
        ...textLightnessSteps.map((step) =>
          at.container(
            fn.style(
              opposite(vars.layerTextLContext),
              fn.lch({ l: step.parentLightness }),
            ),
            set(vars.outsetTextDirection, step.contrastDirection),
            set(vars.outsetTextParentL, step.parentL),
            set(vars.outsetTextAccessibleL, step.accessibleL),
            set(vars.outsetTextChromaCap, step.chromaCap),
          ),
        ),
      ),
    ]),
  ),
);

utility(
  "text-*",
  set(inputs.textC, fn.value(chroma)),
  set(inputs.textH, fn.value(hue)),
  set(inputs.textColor, fn.value(color, "[color]")),
  set(inputs.textPushL, getBarePercentTokenValue()),
);

utility("text-color-*", set(inputs.textColor, fn.value(color, "[*]")));

utility("text-push-*", getRawPercentDeclarations(inputs.textPushL));

utility(
  "ink-*",
  getRawPercentDeclarations(inputs.textA),
  set(vars.text, inkTextDimmedIf),
  set.color(vars.text),
  at.supports.not(IF_SUPPORTS_CONDITION, set(vars.text, inkText)),
);

const textLighten = utility(
  "text-lighten-*",
  getRawPercentDeclarations(inputs.textRelativeL),
);
utility("text-darken-*", getNegatedDeclarations(textLighten));

utility(
  "text-cool-*",
  set(inputs.textH, getHueToward(h, vars.hueCool, getBarePercentTokenValue())),
  set(inputs.textH, getHueToward(h, vars.hueCool, fn.value("[*]"))),
);

utility(
  "text-warm-*",
  set(inputs.textH, getHueToward(h, vars.hueWarm, getBarePercentTokenValue())),
  set(inputs.textH, getHueToward(h, vars.hueWarm, fn.value("[*]"))),
);

const textSaturate = utility(
  "text-saturate-*",
  getRawPercentDeclarations(inputs.textRelativeC, CHROMA_TOKEN_OPTIONS),
);
utility("text-desaturate-*", getNegatedDeclarations(textSaturate));

utility(
  "text-h-rotate-*",
  set(inputs.textRelativeH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility("text-l-*", getRawPercentDeclarations(inputs.textL));

utility(
  "text-c-*",
  set(inputs.textC, fn.value(chroma)),
  getRawPercentDeclarations(inputs.textC, CHROMA_TOKEN_OPTIONS),
);

utility(
  "text-h-*",
  set(inputs.textH, fn.value(hue)),
  set(inputs.textH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility(
  "text-max-*",
  set(inputs.textCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.textLMax),
);

utility(
  "text-min-*",
  set(inputs.textCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.textLMin),
);

utility("text-max-l-*", getRawPercentDeclarations(inputs.textLMax));

utility("text-min-l-*", getRawPercentDeclarations(inputs.textLMin));

utility(
  "text-max-c-*",
  set(inputs.textCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.textCMax, CHROMA_TOKEN_OPTIONS),
);

utility(
  "text-min-c-*",
  set(inputs.textCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.textCMin, CHROMA_TOKEN_OPTIONS),
);

const outlineBaseColor = fn.var(inputs.outlineColor, vars.layer);

const outlineAdjustedLightness = fn.var(
  inputs.outlineL,
  fn.add(l, inputs.outlineRelativeL),
);
const outlineAdjustedChroma = fn.var(
  inputs.outlineC,
  fn.add(c, inputs.outlineRelativeC),
);
const outlineAdjustedHue = fn.var(
  inputs.outlineH,
  fn.add(h, inputs.outlineRelativeH),
);

const outlineColorAdjusted = fn.oklch(outlineBaseColor, {
  l: outlineAdjustedLightness,
  c: outlineAdjustedChroma,
  h: outlineAdjustedHue,
});

const outlinePush = fn.add(
  fn.max(OUTLINE_MIN_PUSH, inputs.outlinePushL),
  fn.mul(vars.contrastT, CONTRAST_SCALE),
);
// The same result as getDirectionalLightness() toward the pushed parent
// lightness, in fewer operations: the direction is 1 or -1, so this is the
// larger lightness for 1 and the smaller one for -1.
const outlineDirectedLightness = fn.mul(
  vars.outlinePushDirection,
  fn.max(
    fn.mul(vars.outlinePushDirection, l),
    fn.add(fn.mul(vars.outlinePushDirection, vars.outlineParentL), outlinePush),
  ),
);

const outlineDirectional = fn.oklch(
  fn.var(vars.outlineAdjusted, outlineBaseColor),
  {
    l: fn.clamp(
      inputs.outlineLMin,
      outlineDirectedLightness,
      inputs.outlineLMax,
    ),
    c: fn.clamp(inputs.outlineCMin, c, inputs.outlineCMax),
  },
);

utility(
  "outline",
  set.outlineColor(vars.outline),
  // Outside any layer, an outline provides the quantized lightness of the
  // canvas to the outlines inside it. Inside a layer, the layer provides it.
  // The query tests the layer context id, because Firefox and Safari match
  // style() without a value on a registered property at its initial value.
  at.container(
    `not ${layerContext.provided}`,
    set(
      vars.layerL,
      fn.oklch(vars.layer, {
        l: fn.round(l, QUANTIZED_LIGHTNESS_INTERVAL),
        c: 0,
        h: 0,
      }),
    ),
    at.supports.not(
      IF_SUPPORTS_CONDITION,
      set(vars.layerTextL, getLayerTextL(vars.layer)),
    ),
  ),
  at.container(fn.style(vars.layerL), set(vars.outline, outlineDirectional)),
  mapLayerLightnessSteps((parentL, isDark) => [
    set(
      vars.outlinePushDirection,
      fn.var(vars.outsetDirection, isDark ? 1 : -1),
    ),
    set(vars.outlineParentL, fn.var(vars.outsetParentL, parentL)),
  ]),
);

function getOutlineAdjustedForToken(
  channel: "c" | "h",
  input: VarProperty,
  value: string,
) {
  return [
    set(input, value),
    set(
      vars.outlineAdjusted,
      fn.oklch(outlineBaseColor, {
        l: outlineAdjustedLightness,
        c: channel === "c" ? fn.var(input, value) : outlineAdjustedChroma,
        h: channel === "h" ? fn.var(input, value) : outlineAdjustedHue,
      }),
    ),
  ];
}

utility(
  "outline-*",
  ...getOutlineAdjustedForToken("c", inputs.outlineC, fn.value(chroma)),
  ...getOutlineAdjustedForToken("h", inputs.outlineH, fn.value(hue)),
  set(inputs.outlineColor, fn.value(color, "[color]")),
  set(inputs.outlinePushL, getBarePercentTokenValue()),
);

utility("outline-color-*", set(inputs.outlineColor, fn.value(color, "[*]")));

utility("outline-push-*", getRawPercentDeclarations(inputs.outlinePushL));

const outlineLighten = utility(
  "outline-lighten-*",
  getRawPercentDeclarations(inputs.outlineRelativeL),
);
utility("outline-darken-*", getNegatedDeclarations(outlineLighten));

utility(
  "outline-cool-*",
  set(
    inputs.outlineH,
    getHueToward(h, vars.hueCool, getBarePercentTokenValue()),
  ),
  set(inputs.outlineH, getHueToward(h, vars.hueCool, fn.value("[*]"))),
);

utility(
  "outline-warm-*",
  set(
    inputs.outlineH,
    getHueToward(h, vars.hueWarm, getBarePercentTokenValue()),
  ),
  set(inputs.outlineH, getHueToward(h, vars.hueWarm, fn.value("[*]"))),
);

const outlineSaturate = utility(
  "outline-saturate-*",
  getRawPercentDeclarations(inputs.outlineRelativeC, CHROMA_TOKEN_OPTIONS),
);
utility("outline-desaturate-*", getNegatedDeclarations(outlineSaturate));

utility(
  "outline-h-rotate-*",
  set(inputs.outlineRelativeH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility("outline-l-*", getRawPercentDeclarations(inputs.outlineL));

utility(
  "outline-c-*",
  set(inputs.outlineC, fn.value(chroma)),
  getRawPercentDeclarations(inputs.outlineC, CHROMA_TOKEN_OPTIONS),
);

utility(
  "outline-h-*",
  set(inputs.outlineH, fn.value(hue)),
  set(inputs.outlineH, getNumericTokenValue("[*]", HUE_TOKEN_OPTIONS)),
);

utility(
  "outline-max-*",
  set(inputs.outlineCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.outlineLMax),
);

utility(
  "outline-min-*",
  set(inputs.outlineCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.outlineLMin),
);

utility("outline-max-l-*", getRawPercentDeclarations(inputs.outlineLMax));

utility("outline-min-l-*", getRawPercentDeclarations(inputs.outlineLMin));

utility(
  "outline-max-c-*",
  set(inputs.outlineCMax, fn.value(chroma)),
  getRawPercentDeclarations(inputs.outlineCMax, CHROMA_TOKEN_OPTIONS),
);

utility(
  "outline-min-c-*",
  set(inputs.outlineCMin, fn.value(chroma)),
  getRawPercentDeclarations(inputs.outlineCMin, CHROMA_TOKEN_OPTIONS),
);

// Firefox can compute a registered length before the font of the element when a
// font-relative unit reaches it only through two or more custom properties,
// such as --x: var(--step) and --step: 0.5em. The unit then uses the font of
// the parent. A 0lh in the value itself makes Firefox wait for the font and the
// line height, which covers em, lh, and the other font-relative units.
// https://github.com/ariakit/ariakit/issues/8637
function getFrameLength(value: string) {
  return fn.exp`calc(${value} + 0lh)`;
}

/**
 * Restores the raw value of an arbitrary math function, such as `calc()`, which
 * the preceding `[number]` branch scales into an invalid length. Tailwind
 * infers math functions as ratios, but not plain numbers or literal lengths. A
 * `[length]` branch would add a declaration to literal lengths too, and
 * Tailwind sorts rules with more declarations first, so they would stop
 * overriding named values.
 */
function getArbitraryMathDeclaration(target: VarProperty) {
  return set(target, getFrameLength(fn.value("[ratio]")));
}

function getFrameBorderWidthDeclarations(target: VarProperty) {
  return [
    set(target, getFrameLength(fn.value("[*]"))),
    set(
      target,
      fn.toPx(fn.value("number", "[number]", '"0", "1", "2", "4", "8"')),
    ),
    getArbitraryMathDeclaration(target),
  ];
}

const frameContext = createContext();

const FRAME_JOIN_CONDITION = `(${fn.style(inputs.frameJoin, 1)}) or ((${fn.style(inputs.frameJoin, "auto")}) and (${fn.style(inputs.frameJoinGap, "0px")}))`;
const frameRingColor = fn.var(
  "--tw-ring-color",
  "--theme(--default-ring-color, currentColor)",
);
// The surface under a border: the element's own layer, unless ak-frame-backdrop
// paints another surface under it.
const frameBorderBackdrop = fn.var(inputs.frameBorderBackdrop, vars.layer);

function getFrameBorderingContextDeclarations() {
  return [
    set(inputs.frameCorners, ""),
    set(inputs.frameBorderingBorder, vars.frameBorder),
    set(inputs.frameBorderingRing, vars.frameRing),
  ];
}

/**
 * Draws the frame ring. Only the utilities that can set a ring width apply it,
 * so a frame without one has no box shadow at all: Firefox paints a zero-width
 * shadow on a rounded box as faint arcs at its corners. The width comes from
 * `ak-frame`, so the rule order between the two utilities does not matter.
 */
function getFrameRingDeclarations(transparentWhenZero = false) {
  // Firefox can paint a colored zero-width shadow at rounded corners. Gate only
  // its alpha so nonzero rings retain their color and other shadows.
  const color = transparentWhenZero
    ? fn.oklch(frameRingColor, {
        a: fn.mul(alpha, fn.exp`sign(${vars.frameRing})`),
      })
    : frameRingColor;
  const spread = fn.add(vars.frameRing, "var(--tw-ring-offset-width)");
  return [
    set(inputs.frameCorners, ""),
    set(inputs.frameRingOn, 1),
    at.apply`ring-[length:${vars.frameRing}]`,
    set(
      "--tw-ring-shadow",
      fn.var(
        vars.frameJoinRingShadow,
        fn.exp`var(--tw-ring-inset,) 0 0 0 ${spread} ${color}`,
      ),
    ),
  ];
}

function getLayerEdgeContextDeclarations() {
  return edgeContext(({ provide }) => [
    set(provide(vars.layerEdgeContext), vars.edge),
    set(provide(vars.layerEdgeSourceContext), 1),
  ]);
}

const FIRST_VISIBLE_SELECTOR = "&:nth-child(1 of :not([hidden],template))";
const LAST_VISIBLE_SELECTOR = "&:not(:has(~ *:not([hidden],template)))";

/**
 * Returns cover/overflow declarations that use calc-based conditionals for axis
 * and edge handling, avoiding container style queries on self properties.
 */
function getFrameStretchDeclarations({
  stretchInset,
  radiusInset,
  childPadding,
  parentRadius,
  parentRow,
  inherit,
  provide,
}: {
  stretchInset: string;
  radiusInset: string;
  childPadding: string;
  parentRadius: string;
  parentRow: string;
  inherit: WithContextParams["inherit"];
  provide: WithContextParams["provide"];
}) {
  const isCol = fn.sub(1, parentRow);
  const isRow = parentRow;
  const negStretchInset = fn.neg(stretchInset);
  // Incorporate user-specified margin (from ak-frame-m-*) additively so both
  // stretch and manual margin adjustments are applied together.
  const totalNegMargin = fn.add(negStretchInset, inputs.frameMargin);
  // Concentric border radius: reduce parent radius by the total visual distance
  // from parent border-box edge to child border-box edge. frameMargin moves the
  // child further inward, so it reduces the radius.
  const childRadius = fn.max(
    fn.sub(parentRadius, fn.add(radiusInset, inputs.frameMargin)),
    "0px",
  );

  // Inherit per-corner flags from the parent stretch element (default: 1 = all
  // corners rounded, provided by the frame utility for non-stretch parents).
  const parentCornerStartStart = inherit(
    vars.frameParentCornerStartStartContext,
    1,
  );
  const parentCornerStartEnd = inherit(
    vars.frameParentCornerStartEndContext,
    1,
  );
  const parentCornerEndStart = inherit(
    vars.frameParentCornerEndStartContext,
    1,
  );
  const parentCornerEndEnd = inherit(vars.frameParentCornerEndEndContext, 1);

  // Own corner factors based on logical edge position and parent layout axis.
  const ownCornerStartStart = inputs.frameStart;
  const ownCornerStartEnd = fn.max(
    fn.mul(isCol, inputs.frameStart),
    fn.mul(isRow, inputs.frameEnd),
  );
  const ownCornerEndStart = fn.max(
    fn.mul(isCol, inputs.frameEnd),
    fn.mul(isRow, inputs.frameStart),
  );
  const ownCornerEndEnd = inputs.frameEnd;

  // Effective corner factors: only round a corner when both this element AND
  // the parent have a rounded corner at the same position.
  const cornerStartStart = fn.mul(ownCornerStartStart, parentCornerStartStart);
  const cornerStartEnd = fn.mul(ownCornerStartEnd, parentCornerStartEnd);
  const cornerEndStart = fn.mul(ownCornerEndStart, parentCornerEndStart);
  const cornerEndEnd = fn.mul(ownCornerEndEnd, parentCornerEndEnd);
  const childCornerStartStart = provide(
    vars.frameParentCornerStartStartContext,
  );
  const childCornerStartEnd = provide(vars.frameParentCornerStartEndContext);
  const childCornerEndStart = provide(vars.frameParentCornerEndStartContext);
  const childCornerEndEnd = provide(vars.frameParentCornerEndEndContext);

  const blockStartMargin = fn.mul(
    fn.max(isRow, fn.mul(isCol, inputs.frameStart)),
    vars.frameMargin,
  );
  const blockEndMargin = fn.mul(
    fn.max(isRow, fn.mul(isCol, inputs.frameEnd)),
    vars.frameMargin,
  );
  const inlineStartMargin = fn.mul(
    fn.max(isCol, fn.mul(isRow, inputs.frameStart)),
    vars.frameMargin,
  );
  const inlineEndMargin = fn.mul(
    fn.max(isCol, fn.mul(isRow, inputs.frameEnd)),
    vars.frameMargin,
  );

  return [
    rule("&:first-child", set(inputs.frameStart, 1)),
    rule(LAST_VISIBLE_SELECTOR, set(inputs.frameEnd, 1)),
    // Keep the frame model aligned with the visual stretch so descendant
    // frames inherit the corrected geometry.
    set(inputs.frameForcedRadius, inputs.frameRadius),
    // The forced radius follows the parent edge that the cover lies on, so
    // the cover keeps its corners for the frames inside it, like
    // ak-frame-force, instead of passing its parent frame through.
    set(inputs.frameCorners, ""),
    set(inputs.frameRadius, childRadius),
    set(inputs.framePadding, childPadding),
    // Override frameMargin so descendants see the total effective margin.
    // This wins over ak-frame's own set(vars.frameMargin, inputs.frameMargin)
    // because ak-frame keeps its custom properties in the base layer and
    // ak-frame-cover doesn't. Important declarations reverse this; see `base()`.
    set(vars.frameMargin, totalNegMargin),
    // Override the frame utility's computed radius so the context propagates
    // the stretch-derived value rather than the frame-* hint radius.
    set(vars.frameRadius, childRadius),
    // Propagate per-corner flags to children.
    set(childCornerStartStart, cornerStartStart),
    set(childCornerStartEnd, cornerStartEnd),
    set(childCornerEndStart, cornerEndStart),
    set(childCornerEndEnd, cornerEndEnd),
    // The custom properties above must still win over the frame modifiers,
    // such as ak-frame-p-*. Only the standard declarations are base styles.
    base(
      // Cross-axis margins always applied; main-axis margins only at edges
      // Col: inline = cross, block = main
      // Row: block = cross, inline = main
      set.marginBlock(fn.join([blockStartMargin, blockEndMargin], " ")),
      set.marginInline(fn.join([inlineStartMargin, inlineEndMargin], " ")),
      // Corner radii: each logical corner inherits its parent's corner state.
      set.borderStartStartRadius(
        fn.mul(childCornerStartStart, vars.frameRadius),
      ),
      set.borderStartEndRadius(fn.mul(childCornerStartEnd, vars.frameRadius)),
      set.borderEndStartRadius(fn.mul(childCornerEndStart, vars.frameRadius)),
      set.borderEndEndRadius(fn.mul(childCornerEndEnd, vars.frameRadius)),
    ),
  ];
}

// The declared radius, plus padding and border when ak-frame-inner applies.
const frameDeclaredRadius = fn.var(
  inputs.frameDeclaredRadius,
  inputs.frameRadius,
);

// A forced radius skips the computation, which is only a fallback.
function preferForcedRadius(value: string) {
  return fn.var(inputs.frameForcedRadius, value);
}

function getFrameParentDistance(inherit: WithContextParams["inherit"]) {
  // A top-level frame has no parent edge, so its margin is no distance, and it
  // keeps its declared radius. Without a parent, the fallback cancels the
  // margin in the distance below, which costs nested frames nothing.
  const parentPadding = inherit(
    vars.frameParentPaddingContext,
    fn.neg(vars.frameMargin),
  );
  const parentBorder = inherit(vars.frameParentBorderContext, "0px");
  return fn.add(parentPadding, parentBorder, vars.frameMargin);
}

// A nested corner pairs with its parent corner only while the distance is less
// than the parent radius, ramping back to the declared radius further in.
// https://github.com/ariakit/ariakit/issues/8629
//
// Declared once on ak-frame via readNested so top-level frames skip it and
// radius utilities emit zero duplicated @container rules. Frames without a
// radius utility leave frameRadiusOn unset, making both declarations IACVT so
// they keep their registered 0px initial value without evaluating calc() or
// tan(atan2()) in any browser. Without a frame with corners above, there is no
// parent radius, so the ramp radius is IACVT too.
const frameNestedRampDeclarations = frameContext.readNested(({ inherit }) => {
  const parentRadius = inherit(vars.frameParentRadiusContext);
  const parentDistance = getFrameParentDistance(inherit);
  // Half the frame height, estimated as padding + border + half a line.
  const halfHeightValue = fn.add(vars.framePadding, vars.frameBorder, "0.5lh");
  const halfHeight = inputs.frameHalfHeight;
  // Also finite when the declared radius is the largest length (rounded-full).
  const roundRadius = fn.min(frameDeclaredRadius, halfHeight);
  // tan(atan2(a, b)) divides lengths where Firefox calc() cannot.
  const roundness = fn.exp`tan(atan2(${roundRadius}, ${halfHeight}))`;
  // 1 up to a roundness of 0.75 (ends at 2x parent radius), 3 for a pill.
  const lineSpeed = fn.clamp(1, fn.sub(fn.mul(roundness, 8), 5), 3);
  // Minimum parent radius avoids division by zero inside a square parent.
  const distanceRatio = fn.exp`tan(atan2(${parentDistance}, ${fn.max(
    parentRadius,
    "0.25em",
  )}))`;
  const lineProgress = fn.sub(fn.double(distanceRatio), 1);
  const lineRadius = fn.div(fn.mul(roundRadius, lineSpeed, lineProgress), 3);
  const rampRadius = fn.min(
    frameDeclaredRadius,
    fn.exp`max(0.125em, ${fn.half(parentRadius)}, ${lineRadius})`,
  );
  return [
    set(
      inputs.frameHalfHeight,
      preferForcedRadius(
        fn.exp`${fn.var(inputs.frameRadiusOn)} ${halfHeightValue}`,
      ),
    ),
    set(
      inputs.frameRampRadius,
      preferForcedRadius(fn.exp`${fn.var(inputs.frameRadiusOn)} ${rampRadius}`),
    ),
  ];
});

utility(
  "frame",
  base(
    set(vars.framePadding, inputs.framePadding),
    set(vars.frameGap, inputs.frameGapLength),
    set(vars.frameMargin, inputs.frameMargin),
    set(vars.frameBorder, inputs.frameBorder),
    set(vars.frameRing, inputs.frameRing),
    // A ring paints over the parent layer; a border paints over the element's
    // own layer (or ak-frame-backdrop). Where if() works, skip color-mix() on
    // every frame.
    set(
      vars.frameBackdrop,
      fn.if(
        [[fn.style(vars.frameRing, "0px"), frameBorderBackdrop]],
        vars.layerParent,
      ),
    ),
    set.padding(vars.framePadding),
    set.scrollPadding(vars.framePadding),
    set.borderRadius(vars.frameRadius),
    set.margin(vars.frameMargin),
    // Valid only when a radius, force, cover, border, ring, or bordering
    // utility sets frameCorners to empty; unset frames pass their parent's
    // corners through via var() fallback without trig or length-sign math.
    set(
      inputs.frameOwnRadius,
      fn.exp`${fn.var(inputs.frameCorners)} ${vars.frameRadius}`,
    ),
    set(
      inputs.frameOwnBorder,
      fn.exp`${fn.var(inputs.frameCorners)} ${vars.frameBorder}`,
    ),
    at.supports(
      `(not ${IF_SUPPORTS_CONDITION}) and ${COLOR_MIX_SUPPORTS_CONDITION}`,
      set(
        inputs.frameRingBackdrop,
        fn.colorMix(
          "oklab",
          fn.exp`${fn.mul(
            fn.var(inputs.frameRingOn),
            fn.exp`sign(${vars.frameRing})`,
            "100%",
          )} ${vars.layerParent}`,
          frameBorderBackdrop,
        ),
      ),
      set(
        vars.frameBackdrop,
        fn.var(inputs.frameRingBackdrop, frameBorderBackdrop),
      ),
    ),
    frameNestedRampDeclarations,
    frameContext(({ provide, inherit }) => {
      const parentDistance = getFrameParentDistance(inherit);
      // Without a frame with corners above, the fallback cancels the distance
      // below, so the frame keeps its declared radius, as top-level frames do.
      const parentRadius = inherit(
        vars.frameParentRadiusContext,
        fn.add(frameDeclaredRadius, parentDistance),
      );
      const parentBorderingBorder = inherit(
        vars.frameParentBorderingBorderContext,
        "0px",
      );
      const parentBorderingRing = inherit(
        vars.frameParentBorderingRingContext,
        "0px",
      );
      const autoRadius = fn.max(
        fn.sub(parentRadius, parentDistance),
        inputs.frameRampRadius,
      );
      return [
        set(vars.frameRadius, preferForcedRadius(autoRadius)),
        // Frames with corners provide their own radius and border. Frames
        // without corners pass their parent's radius and accumulated distance
        // through. Without a frame with corners above, they provide no radius,
        // and on top-level frames parentDistance is already 0px, so the border
        // is the element's own.
        set(
          inputs.frameProvidedBorder,
          fn.var(
            inputs.frameOwnBorder,
            fn.add(vars.frameBorder, parentDistance),
          ),
        ),
        // frameOwnRadius reads the registered frameRadius, so the radius that
        // passes through nested frames is a plain length.
        set(
          provide(vars.frameParentRadiusContext),
          fn.var(inputs.frameOwnRadius, inherit(vars.frameParentRadiusContext)),
        ),
        set(provide(vars.frameParentPaddingContext), vars.framePadding),
        set(provide(vars.frameParentBorderContext), inputs.frameProvidedBorder),
        // Plain widths, so that the values don't grow with each nested frame.
        set(
          provide(vars.frameParentBorderingBorderContext),
          fn.var(inputs.frameBorderingBorder, parentBorderingBorder),
        ),
        set(
          provide(vars.frameParentBorderingRingContext),
          fn.var(inputs.frameBorderingRing, parentBorderingRing),
        ),
        set(provide(vars.frameParentRowContext), inputs.frameRow),
        // Default: all corners rounded (non-stretch parents).
        set(provide(vars.frameParentCornerStartStartContext), 1),
        set(provide(vars.frameParentCornerStartEndContext), 1),
        set(provide(vars.frameParentCornerEndStartContext), 1),
        set(provide(vars.frameParentCornerEndEndContext), 1),
      ];
    }),
  ),
);

// A forced radius is a declared shape, also without a radius utility, so the
// frame keeps its corners for the frames inside it. It includes the padding and
// the border of ak-frame-inner.
utility(
  "frame-force",
  set(inputs.frameForcedRadius, frameDeclaredRadius),
  set(inputs.frameCorners, ""),
);

// The declared radius becomes the radius at the padding edge: adds padding and
// border when the declared radius is positive, so square themes stay square.
utility(
  "frame-inner",
  set(
    inputs.frameInnerDistance,
    fn.mul(
      fn.add(vars.framePadding, vars.frameBorder),
      fn.max(0, fn.exp`sin(atan2(${inputs.frameRadius}, 0px))`),
    ),
  ),
  set(
    inputs.frameDeclaredRadius,
    fn.add(inputs.frameRadius, inputs.frameInnerDistance),
  ),
);

utility(
  "frame-*",
  set(inputs.frameRadius, getFrameLength(fn.value(radius, "[*]"))),
  set(inputs.frameCorners, ""),
  set(inputs.frameRadiusOn, ""),
  set(inputs.framePadding, getFrameLength(fn.modifier(spacing, "[*]"))),
  set(inputs.framePadding, getFrameLength(fn.spacing(fn.modifier("number")))),
);

utility(
  "frame-rounded-*",
  set(inputs.frameRadius, getFrameLength(fn.value(radius, "[*]"))),
  set(inputs.frameCorners, ""),
  set(inputs.frameRadiusOn, ""),
);
// A declared radius of 0 is a declared shape, so the frame keeps its corners
// for the frames inside it. Near the parent edge, a nested frame still takes
// the concentric radius. Its minimum radius is 0, because it takes the smaller
// of the declared radius and the minimum.
utility(
  "frame-rounded-none",
  set(inputs.frameRadius, "0px"),
  set(inputs.frameCorners, ""),
);

utility(
  "frame-p-*",
  set(inputs.framePadding, getFrameLength(fn.value(spacing, "[*]"))),
  set(inputs.framePadding, getFrameLength(fn.spacing(fn.value("number")))),
);

// Unlike the padding, ak-frame doesn't set the gap property, so frames without
// this utility keep the gap of other rules, also from a lower cascade layer.
// It's a base style, so a gap utility on the element replaces it.
utility(
  "frame-gap-*",
  set(inputs.frameGap, fn.value(spacing, "[*]")),
  set(inputs.frameGap, fn.spacing(fn.value("number"))),
  // Only elements with a gap compute the length. They publish it also when
  // they aren't frames, such as a group with its frame turned off.
  set(inputs.frameGapLength, getFrameLength(fn.var(inputs.frameGap))),
  set(vars.frameGap, inputs.frameGapLength),
  base(set.gap(fn.var(inputs.frameGap))),
);

const frameMargin = utility(
  "frame-m-*",
  set(inputs.frameMargin, getFrameLength(fn.value(spacing, "[*]"))),
  set(
    inputs.frameMargin,
    getFrameLength(fn.spacing(fn.value("number", "[number]"))),
  ),
  getArbitraryMathDeclaration(inputs.frameMargin),
);
utility("-frame-m-*", getNegatedDeclarations(frameMargin));

utility(
  "frame-cover",
  frameContext(({ inherit, provide }) => {
    const parentPadding = inherit(vars.frameParentPaddingContext, "0px");
    const parentBorder = inherit(vars.frameParentBorderContext, "0px");
    const parentRadius = inherit(vars.frameParentRadiusContext, "0px");
    const parentRow = inherit(vars.frameParentRowContext, "0");
    // Stretch past parent content box by the child's own border width so the
    // child's content box aligns with the parent's content box. This also
    // collapses borders/rings when both parent and child have them.
    const stretchInset = fn.add(parentPadding, inputs.frameBorder);
    const radiusInset = fn.sub(parentBorder, inputs.frameBorder);
    return getFrameStretchDeclarations({
      stretchInset,
      radiusInset,
      childPadding: parentPadding,
      parentRadius,
      parentRow,
      inherit,
      provide,
    });
  }),
);

/**
 * Draws a border on the sides of a frame that face a sibling on the parent's
 * main axis. The first frame omits its start side and the last frame omits its
 * end side. The body stays small because each width and variant emits it again.
 */
function getFrameDivideDeclarations() {
  const widths = fn.join(
    [
      fn.mul(inputs.frameDivide, fn.invert(inputs.frameStart)),
      fn.mul(inputs.frameDivide, fn.invert(inputs.frameEnd)),
    ],
    " ",
  );
  return [
    // Flags like those of ak-frame-cover, so the utility also works without it.
    // Hidden siblings do not count on either side.
    rule(FIRST_VISIBLE_SELECTOR, set(inputs.frameStart, 1)),
    rule(LAST_VISIBLE_SELECTOR, set(inputs.frameEnd, 1)),
    set.borderBlockWidth(widths),
    // The query reads the orientation that the element inherits from its
    // parent, not one that the element sets for its own children.
    at.container(
      fn.style(inputs.frameRow, 1),
      set.borderBlockWidth("0px"),
      set.borderInlineWidth(widths),
    ),
  ];
}

utility(
  "frame-divide",
  set(inputs.frameDivide, "1px"),
  getFrameDivideDeclarations(),
);
utility(
  "frame-divide-*",
  getFrameBorderWidthDeclarations(inputs.frameDivide),
  getFrameDivideDeclarations(),
);

// The width of the parent frame's edge, as in ak-frame-bordering-inherit.
utility(
  "frame-divide-inherit",
  frameContext.read(({ inherit }) => [
    set(
      inputs.frameDivide,
      fn.max(
        inherit(vars.frameParentBorderingBorderContext, "0px"),
        inherit(vars.frameParentBorderingRingContext, "0px"),
      ),
    ),
  ]),
  getFrameDivideDeclarations(),
);

utility("frame-row", set(inputs.frameRow, 1));
utility("frame-col", set(inputs.frameRow, 0));

utility("frame-start", set(inputs.frameStart, 1));
utility("frame-end", set(inputs.frameEnd, 1));

utility("frame-join", set.isolation("isolate"), set(inputs.frameJoin, 1));

// Compute joined ring paint in the static item utility. Dynamic ring utilities
// only read it, and zero-width colors stay transparent to avoid Firefox arcs.
const frameJoinRingAlpha = fn.mul(alpha, fn.exp`sign(${vars.frameRing})`);
const frameJoinRingColor = fn.oklch(frameRingColor, {
  a: frameJoinRingAlpha,
});
const frameJoinRingSurface = fn.oklch(vars.layer, { a: frameJoinRingAlpha });

utility(
  "frame-join-item",
  at.container(
    FRAME_JOIN_CONDITION,
    set.zIndex(inputs.frameJoinActive),
    rule(
      "&:not([hidden])",
      set.position("relative"),
      rule(FIRST_VISIBLE_SELECTOR, set(inputs.frameStart, 1)),
      rule(LAST_VISIBLE_SELECTOR, set(inputs.frameEnd, 1)),
      // The owner's surface covers the old edge before its translucent edge
      // paints. The flag also works when layer-transparent comes from @apply.
      set(
        inputs.frameJoinFill,
        fn.exp`sign(${fn.add(vars.frameBorder, vars.frameRing)})`,
      ),
      set.backgroundClip("border-box"),
      set(
        vars.frameJoinRingShadow,
        `var(--tw-ring-inset,) 0 0 0 calc(${fn.var(vars.frameRing)} + var(--tw-ring-offset-width, 0px)) ${frameJoinRingColor}, 0 0 0 ${fn.var(vars.frameRing)} ${frameJoinRingSurface}`,
      ),
      ...frameContext(({ inherit, provide }) => {
        const row = inherit(vars.frameParentRowContext, 0);
        const col = fn.invert(row);
        // Preserve cover's outside stretch; only internal edges get the join.
        const margin = fn.add(
          inputs.frameMargin,
          fn.div(fn.sub(vars.frameRing, vars.frameBorder), 2),
        );
        const startMargin = fn.add(
          fn.mul(inputs.frameStart, vars.frameMargin),
          fn.mul(fn.invert(inputs.frameStart), margin),
        );
        const endMargin = fn.add(
          fn.mul(inputs.frameEnd, vars.frameMargin),
          fn.mul(fn.invert(inputs.frameEnd), margin),
        );
        const startStart = fn.mul(
          inputs.frameStart,
          inherit(vars.frameParentCornerStartStartContext, 1),
        );
        const startEnd = fn.mul(
          fn.max(fn.mul(col, inputs.frameStart), fn.mul(row, inputs.frameEnd)),
          inherit(vars.frameParentCornerStartEndContext, 1),
        );
        const endStart = fn.mul(
          fn.max(fn.mul(col, inputs.frameEnd), fn.mul(row, inputs.frameStart)),
          inherit(vars.frameParentCornerEndStartContext, 1),
        );
        const endEnd = fn.mul(
          inputs.frameEnd,
          inherit(vars.frameParentCornerEndEndContext, 1),
        );
        return [
          at.container(
            fn.style(inputs.frameRow, 1),
            set.marginInlineStart(startMargin),
            set.marginInlineEnd(endMargin),
          ),
          at.container(
            fn.style(inputs.frameRow, 0),
            set.marginBlockStart(startMargin),
            set.marginBlockEnd(endMargin),
          ),
          at.container(
            fn.style(vars.framePadding, "0px"),
            set.borderStartStartRadius(fn.mul(startStart, vars.frameRadius)),
            set.borderStartEndRadius(fn.mul(startEnd, vars.frameRadius)),
            set.borderEndStartRadius(fn.mul(endStart, vars.frameRadius)),
            set.borderEndEndRadius(fn.mul(endEnd, vars.frameRadius)),
            set(provide(vars.frameParentCornerStartStartContext), startStart),
            set(provide(vars.frameParentCornerStartEndContext), startEnd),
            set(provide(vars.frameParentCornerEndStartContext), endStart),
            set(provide(vars.frameParentCornerEndEndContext), endEnd),
          ),
        ];
      }),
    ),
  ),
);

// A group without ak-frame-gap-* joins by its padding, which its gap often
// follows, as in a gap of --ak-frame-padding.
utility(
  "frame-join-auto",
  set(inputs.frameJoin, "auto"),
  set(inputs.frameJoinGap, fn.var(inputs.frameGap, vars.framePadding)),
);
utility("frame-join-active", set(inputs.frameJoinActive, 1));
// The level ranks active states. An item owns the edges that it shares with a
// neighbor of a lower level, and the later item wins a tie.
utility(
  "frame-join-active-*",
  set(inputs.frameJoinActive, fn.value("integer", "[integer]")),
);

utility(
  "frame-border",
  set(inputs.frameBorder, "1px"),
  set.borderWidth(inputs.frameBorder),
  getFrameBorderingContextDeclarations(),
  getLayerEdgeContextDeclarations(),
);
utility(
  "frame-border-*",
  getFrameBorderWidthDeclarations(inputs.frameBorder),
  set.borderWidth(inputs.frameBorder),
  getFrameBorderingContextDeclarations(),
  getLayerEdgeContextDeclarations(),
);

utility(
  "frame-ring",
  set(inputs.frameRing, "1px"),
  getFrameRingDeclarations(),
  // Forced colors suppress ring shadows; the real edge also supplies the
  // border width used by nested, covered, and joined frames.
  at.variant(
    "forced-colors",
    set(inputs.frameBorder, "1px"),
    set.borderWidth(inputs.frameBorder),
    set(inputs.frameRing, "0px"),
  ),
  getFrameBorderingContextDeclarations(),
  getLayerEdgeContextDeclarations(),
);
utility(
  "frame-ring-*",
  getFrameBorderWidthDeclarations(inputs.frameRing),
  getFrameRingDeclarations(),
  at.variant(
    "forced-colors",
    ...getFrameBorderWidthDeclarations(inputs.frameBorder),
    set.borderWidth(inputs.frameBorder),
    set(inputs.frameRing, "0px"),
  ),
  getFrameBorderingContextDeclarations(),
  getLayerEdgeContextDeclarations(),
);

/**
 * Picks a border or a ring for an adaptive edge. A `bordered` flag of 1 keeps a
 * border in every case.
 */
function getFrameBorderingDarkLight(bordered?: VarProperty) {
  // When the layer is darkening relative to its parent (ak-layer-darken-*),
  // reverse the border/ring condition so the edge style matches the visual
  // context: border for darker surfaces, ring for lighter ones.
  const isDarkening = vars.frameBorderingDarkening;
  const isLightening = fn.invert(vars.frameBorderingDarkening);
  const getBorder = (factor: Value) =>
    fn.mul(bordered ? fn.max(factor, bordered) : factor, inputs.frameBordering);
  const getRing = (factor: Value) =>
    fn.mul(factor, bordered ? fn.invert(bordered) : 1, inputs.frameBordering);
  return [
    set(
      vars.frameBorderingDarkening,
      fn.binary(fn.neg(inputs.layerIdleRelativeL)),
    ),
    at.variant(
      dark,
      set(inputs.frameBorder, getBorder(isLightening)),
      set.borderWidth(getBorder(isLightening)),
      set(inputs.frameRing, getRing(isDarkening)),
    ),
    at.variant(
      light,
      set(inputs.frameBorder, getBorder(isDarkening)),
      set.borderWidth(getBorder(isDarkening)),
      set(inputs.frameRing, getRing(isLightening)),
    ),
    // Forced colors remove ring shadows. Use a real edge and update the frame
    // geometry with it, leaving the outline available for keyboard focus.
    at.variant(
      "forced-colors",
      set(inputs.frameBorder, inputs.frameBordering),
      set.borderWidth(inputs.frameBordering),
      set(inputs.frameRing, "0px"),
    ),
  ];
}

utility(
  "frame-bordering",
  set(inputs.frameBordering, "1px"),
  getFrameBorderingDarkLight(),
  getFrameRingDeclarations(true),
  getFrameBorderingContextDeclarations(),
  getLayerEdgeContextDeclarations(),
);

utility(
  "frame-bordering-inherit",
  getFrameRingDeclarations(true),
  frameContext.read(({ inherit }) => {
    const parentRing = inherit(vars.frameParentBorderingRingContext, "0px");
    return [
      set(
        inputs.frameBordering,
        fn.max(
          inherit(vars.frameParentBorderingBorderContext, "0px"),
          parentRing,
        ),
      ),
      set(inputs.frameOnParentRing, fn.exp`sign(${parentRing})`),
      ...getFrameBorderingDarkLight(inputs.frameBackdropOn),
    ];
  }),
);

/**
 * Makes an inherited adaptive edge a border. Where it lies on a parent ring,
 * this paints the backdrop under the border, so the border looks like the ring
 * over that surface and covers the parent ring instead of adding to it. Without
 * ak-frame-bordering-inherit, the layers stay transparent. Forced colors remove
 * the gradients and turn the parent ring into a border.
 */
function getFrameBackdropDeclarations() {
  const onRing = inputs.frameOnParentRing;
  const backdrop = fn.var(inputs.frameBackdrop, vars.layerParent);
  // Off a parent ring, both layers are transparent, so the element paints as it
  // does with a plain border.
  const getLayer = (color: string | VarProperty) =>
    fn.exp`linear-gradient(${fn.oklch(color, { a: fn.mul(alpha, onRing) })} 0 0)`;
  return [
    set(inputs.frameBackdropOn, 1),
    withColorMixSupport(
      set(
        inputs.frameBorderBackdrop,
        fn.colorMix("oklab", vars.layer, backdrop, fn.mul(onRing, "100%")),
      ),
    ),
    set.backgroundImage(
      fn.join([getLayer(vars.layer), getLayer(backdrop)], ", "),
    ),
    set.backgroundClip("padding-box, border-box"),
  ];
}

utility("frame-backdrop", base(getFrameBackdropDeclarations()));

utility(
  "frame-backdrop-*",
  set(inputs.frameBackdrop, fn.value(color, "[*]")),
  getFrameBackdropDeclarations(),
);

utility(
  "frame-bordering-*",
  getFrameBorderWidthDeclarations(inputs.frameBordering),
  getFrameBorderingDarkLight(),
  getFrameRingDeclarations(true),
  getFrameBorderingContextDeclarations(),
  getLayerEdgeContextDeclarations(),
);

// A layer on the root or body element usually covers the whole page, so no
// surface shows around it, and ak-outset on its children reads its color.
const canvasLayer = rule(":root, body", set(vars.layerCanvasFlag, 0));

export const input = [
  theme,
  root,
  canvasLayer,
  disabled,
  dark,
  light,
  darkHigh,
  darkLow,
  lightLow,
  lightHigh,
  outsetDark,
  outsetLight,
  outsetDarkHigh,
  outsetDarkLow,
  outsetLightLow,
  outsetLightHigh,
  ...utilities,
  ...Object.values(vars),
  ...Object.values(inputs),
];
