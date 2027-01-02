import * as ak from "@ariakit/react";
import {
  useEvent,
  useMergeRefs,
  useSafeLayoutEffect,
} from "@ariakit/react-utils";
import { fireEvent, getWindow } from "@ariakit/utils";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import {
  createOptionalRender,
  createRender,
  getRenderProps,
} from "../react-utils/create-render.react.ts";
import {
  DescriptionContext,
  useDescribedBy,
  useDescription,
} from "../react-utils/use-description.react.ts";
import {
  slider,
  sliderDescription,
  sliderField,
  sliderFill,
  sliderInput,
  sliderLabel,
  sliderMark,
  sliderMarkLabel,
  sliderMarks,
  sliderThumb,
  sliderTrack,
  sliderValue,
  sliderValueInput,
} from "../styles/slider.ts";
import { isDocumentOrShadowRoot } from "../utils/is-document-or-shadow-root.ts";
import type { SliderFormat, SliderLimits } from "../utils/slider-value.ts";
import {
  formatSliderValues,
  getDefaultSliderFormat,
  getNearestSliderValue,
  getSliderLargeStep,
  getSliderLimits,
  getSliderMarks,
  getSliderRatio,
  getSliderStepCount,
  getSliderValueAt,
} from "../utils/slider-value.ts";

type NativeInputProps = ak.RoleProps<"input">;

/** The most steps that a slider can have to show its marks by default. */
const MAX_DEFAULT_MARK_STEPS = 20;

type SliderThumbName = "start" | "end";

interface SliderFieldContextValue {
  /** One value, or the start and the end of a range. */
  values: readonly number[];
  /** The values after a form reset. */
  resetValues: readonly number[];
  limits: SliderLimits;
  disabled?: boolean;
  inside: boolean;
  inputId: string;
  labelId: string;
  describedBy?: string;
  /** The text of all values, such as `$120 – $480`. */
  text: string;
  /** Formats one value. Undefined without a `format`. */
  formatValue?: (value: number) => string;
  setValueAt: (index: number, value: number) => void;
  reset: () => void;
}

const SliderFieldContext = React.createContext<SliderFieldContextValue | null>(
  null,
);

interface SliderContextValue {
  limits: SliderLimits;
  /** The filled part of the track, from `0` to `1`. */
  start: number;
  end: number;
  /** Whether the track has text inside it. */
  inside?: boolean;
  /** The thumb of a range that the part in the context is. */
  thumb?: SliderThumbName;
}

const SliderContext = React.createContext<SliderContextValue | null>(null);

function useSliderFieldContext(name: string) {
  const field = React.useContext(SliderFieldContext);
  if (!field) throw new Error(`${name} must be in a SliderField`);
  return field;
}

/** Returns the position of the value that the input has now. */
function getInputRatio(input: HTMLInputElement) {
  const { min, max } = input;
  return getSliderRatio(input.valueAsNumber, getSliderLimits({ min, max }));
}

/**
 * Returns `1` when an arrow key raises the value, and `-1` when it lowers it.
 */
function getArrowDirection(key: string, input: HTMLInputElement) {
  if (key === "ArrowUp") return 1;
  if (key === "ArrowDown") return -1;
  const { direction } = getWindow(input).getComputedStyle(input);
  if (key === "ArrowRight") return direction === "rtl" ? -1 : 1;
  if (key === "ArrowLeft") return direction === "rtl" ? 1 : -1;
  return 0;
}

/**
 * Returns whether an arrow key, the wheel, or a button of the browser changed a
 * number input. People finish a typed number later.
 */
function isNumberInputStep(event: Event) {
  if (!("inputType" in event)) return true;
  // Only Firefox gives a step a type.
  return event.inputType === "insertReplacementText";
}

/**
 * Gives the input the reset value when its form resets, and then calls the
 * function. Without a reset value, the input takes its `defaultValue`.
 */
function useFormReset(
  inputRef: React.RefObject<HTMLInputElement | null>,
  resetValue: number | undefined,
  callback: () => void,
) {
  const getResetValue = useEvent(() => resetValue);
  const handleReset = useEvent(callback);

  // Reset fires no input event. Listen on the root because form ownership can
  // change and reset cannot escape a shadow root. Detached trees may later join
  // a form in the document.
  React.useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const rootNode = input.getRootNode();
    const root = isDocumentOrShadowRoot(rootNode)
      ? rootNode
      : input.ownerDocument;
    const win = getWindow(input);
    const onReset = (event: Event) => {
      const input = inputRef.current;
      if (!input) return;
      if (event.target !== input.form) return;
      // The form applies the reset on return from this event, when no other
      // listener cancels it. It reads this property, in which React keeps the
      // current value of a controlled input.
      const nextValue = getResetValue();
      if (nextValue != null) {
        input.defaultValue = `${nextValue}`;
      }
      // Each reset has its own timeout, because a listener can cancel only one
      // of them.
      win.setTimeout(() => {
        // The component can unmount first.
        if (!inputRef.current) return;
        const { value } = input;
        if (event.defaultPrevented) {
          if (nextValue != null) {
            input.defaultValue = value;
          }
          return;
        }
        if (nextValue != null) {
          // React tracks the value property and did not see the reset. It would
          // ignore a change back to the value from before. An uncontrolled
          // input would stop following its defaultValue.
          input.value = value;
        }
        handleReset();
      });
    };
    root.addEventListener("reset", onReset, true);
    return () => root.removeEventListener("reset", onReset, true);
  }, [inputRef, getResetValue, handleReset]);
}

interface UseSliderInputParams {
  props: NativeInputProps;
  /** Which value of the field the input has. */
  index: number;
  /** The default value of an input without value props. */
  initialValue?: number;
  /** Changes the new value of the input before others read it. */
  limitInput?: (input: HTMLInputElement) => void;
}

/**
 * Returns the props of a native range input and the position of its value. In a
 * `SliderField`, the field has the value.
 */
function useSliderInput({
  props,
  index,
  initialValue,
  limitInput,
}: UseSliderInputParams) {
  const field = React.useContext(SliderFieldContext);
  const { ref, onInput, onChange, onKeyDown, ...rest } = props;
  const limits = field?.limits ?? getSliderLimits(rest);
  const { min, max, step } = limits;
  const fieldValue = field?.values[index];
  const inputProps: NativeInputProps = {
    ...rest,
    // Without a min, a native input counts its steps from its default value, so
    // the two inputs of a range could have different steps.
    min,
    max,
    step,
    defaultValue:
      rest.value == null ? (rest.defaultValue ?? initialValue) : undefined,
    ...(field && {
      disabled: rest.disabled ?? field.disabled,
      defaultValue: undefined,
      value: fieldValue,
      "aria-valuetext":
        rest["aria-valuetext"] ??
        (fieldValue == null ? undefined : field.formatValue?.(fieldValue)),
    }),
  };
  const { value, defaultValue } = inputProps;
  const controlled = value != null;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const mergedRef = useMergeRefs(ref, inputRef);

  // The server and the first render estimate the position from the props.
  const [inputRatio, setInputRatio] = React.useState(() => {
    const firstValue = value ?? defaultValue;
    // A native range input with no value starts in the middle.
    if (firstValue == null) {
      return getSliderRatio(getSliderValueAt(0.5, limits), limits);
    }
    const nearest = getNearestSliderValue(Number(firstValue), limits);
    return getSliderRatio(nearest, limits);
  });
  const ratio =
    fieldValue == null ? inputRatio : getSliderRatio(fieldValue, limits);

  // Read the input after it rounds the value to the step, and again when the
  // value props or the range change. An input that the user has not changed
  // follows a new defaultValue. When the user moved a controlled slider before
  // hydration, React puts the value back in the next render, so the position is
  // also a dependency. The field rounds its value like the input, so a new
  // value does not render all marks a second time.
  useSafeLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const nextRatio = getInputRatio(input);
    if (nextRatio === ratio) return;
    setInputRatio(nextRatio);
  }, [ratio, value, defaultValue, min, max, step]);

  useFormReset(inputRef, field?.resetValues[index], () => {
    if (field) {
      // Once for both inputs of a range.
      if (index === 0) {
        field.reset();
      }
      return;
    }
    const input = inputRef.current;
    if (!input) return;
    setInputRatio(getInputRatio(input));
  });

  // Call this after the event handlers of the app, which can change the input,
  // such as to snap to a value.
  const updateInputRatio = (input: HTMLInputElement) => {
    // React restores controlled values after the event, so the effect tracks
    // those.
    if (controlled) return;
    setInputRatio(getInputRatio(input));
  };

  // Limit the value in both events. React calls onInput first, and the app can
  // set another value there. A script can also send only a change event.
  const handleInput: NativeInputProps["onInput"] = (event) => {
    const input = event.currentTarget;
    limitInput?.(input);
    onInput?.(event);
    // React does not call onChange for the value from before a form reset.
    updateInputRatio(input);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    limitInput?.(input);
    field?.setValueAt(index, input.valueAsNumber);
    onChange?.(event);
    updateInputRatio(input);
  };

  // Browsers move by one step with an arrow key, also with Shift.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (!event.shiftKey) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const input = event.currentTarget;
    const direction = getArrowDirection(event.key, input);
    if (!direction) return;
    event.preventDefault();
    const previousValue = input.value;
    // The input rounds and limits the number. React would ignore the event
    // after a change of the value property, which it tracks.
    input.valueAsNumber += direction * getSliderLargeStep(limits);
    if (input.value === previousValue) return;
    fireEvent(input, "input", { bubbles: true });
    fireEvent(input, "change", { bubbles: true });
  };

  return {
    field,
    ratio,
    inputRef,
    limits,
    inputProps: {
      ...inputProps,
      ref: mergedRef,
      onInput: handleInput,
      onChange: handleChange,
      onKeyDown: handleKeyDown,
    },
  };
}

interface SliderInputProps
  extends NativeInputProps, VariantProps<typeof sliderInput> {}

function SliderInput(props: SliderInputProps) {
  const [variantProps, rest] = splitProps(props, sliderInput);
  return (
    <ak.Role.input
      {...sliderInput.jsx(variantProps)}
      // Safari does not focus a range input on click without a tab index.
      tabIndex={0}
      {...rest}
      type="range"
    />
  );
}

/**
 * Returns the marks that a slider has without a `marks` prop. Lines for many
 * steps would be too close to each other to help people find a value.
 */
function getDefaultMarks(limits: SliderLimits): SliderPartsProps["marks"] {
  const steps = getSliderStepCount(limits);
  if (steps < 1) return false;
  if (steps > MAX_DEFAULT_MARK_STEPS) return false;
  return {};
}

/** The parts that `Slider` and `SliderRange` draw under their inputs. */
export interface SliderPartsProps extends Omit<
  VariantProps<typeof slider>,
  "$value" | "$start" | "$thickness" | "$shape" | "$inside"
> {
  /**
   * Marks for the steps of the slider: `SliderMarks` props, or a custom
   * element. A slider with 20 steps or fewer shows a ruler by default. Use
   * `false` to remove it. With more steps, or with `step="any"`, pass the props
   * to show marks.
   */
  marks?: React.ReactElement | SliderMarksProps | false;
  /** Custom track element or props to render a `SliderTrack`. */
  track?: React.ReactElement<SliderTrackProps> | SliderTrackProps;
  /** Custom fill element or props to render a `SliderFill`. */
  fill?: React.ReactElement | SliderFillProps;
  /**
   * Custom thumb element or props to render a `SliderThumb`. Both thumbs of a
   * range take them.
   */
  thumb?: React.ReactElement | SliderThumbProps;
}

interface SliderBaseProps
  extends SliderPartsProps, Omit<SliderContextValue, "thumb"> {
  dir?: string;
  range?: boolean;
  /** The native inputs. */
  children: React.ReactNode;
}

function SliderBase({
  dir,
  range,
  inside,
  limits,
  start,
  end,
  marks = getDefaultMarks(limits),
  track,
  fill,
  thumb,
  children,
  ...variantProps
}: SliderBaseProps) {
  const context: SliderContextValue = { limits, start, end, inside };
  // The thumb and the input also need the size and the shape of the track.
  const trackProps = getRenderProps(track);
  const rootProps = slider.jsx({
    ...variantProps,
    $value: end,
    $start: range ? start : undefined,
    $thickness: trackProps?.$thickness,
    $shape: trackProps?.$shape,
    $inside: inside,
  });
  return (
    // The drawn parts take the direction of the wrapper, so dir goes there.
    <div dir={dir} {...rootProps}>
      {children}
      <SliderContext.Provider value={context}>
        <ak.Role render={createRender(SliderTrack, track)}>
          <ak.Role render={createRender(SliderFill, fill)} />
        </ak.Role>
        {createOptionalRender(SliderMarks, marks)}
        {range && (
          <SliderContext.Provider value={{ ...context, thumb: "start" }}>
            <ak.Role render={createRender(SliderThumb, thumb)} />
          </SliderContext.Provider>
        )}
        <ak.Role render={createRender(SliderThumb, thumb)} />
      </SliderContext.Provider>
    </div>
  );
}

export interface SliderProps extends NativeInputProps, SliderPartsProps {}

/**
 * Renders a native range input over a drawn track, fill, and thumb. Variant
 * props, `className`, `style`, and `dir` go to the wrapper. Every other prop
 * goes to the input, which takes `value` or `defaultValue`, `min`, `max`, and
 * `step`, and calls `onChange` while the value changes. An arrow key moves the
 * value by one step, and with Shift by a tenth of the range. Name the input
 * with `aria-label` or a label element. In a `SliderField`, the field has the
 * value, the limits, the id, and the label. With 20 steps or fewer, it has a
 * mark for each step, which `marks` changes or removes.
 * @example
 * <Slider aria-label="Volume" defaultValue={40} />
 * @example
 * <Slider
 *   aria-label="Radius"
 *   min={0}
 *   max={3}
 *   value={radius}
 *   onChange={(event) => setRadius(event.currentTarget.valueAsNumber)}
 * />
 * @example
 * // A few steps without marks.
 * <Slider aria-label="Columns" min={1} max={4} marks={false} />
 * @example
 * // A tall pin with a hole, over a ruler.
 * <Slider
 *   aria-label="Length"
 *   max={10}
 *   step={0.1}
 *   $thumbKind="pin"
 *   thumb={{ $hole: true }}
 *   marks={{ step: 0.1, majorStep: 1 }}
 * />
 */
export function Slider({
  dir,
  marks,
  track,
  fill,
  thumb,
  ...props
}: SliderProps) {
  const [variantProps, rest] = splitProps(props, slider);
  const { field, ratio, limits, inputProps } = useSliderInput({
    props: rest,
    index: 0,
  });
  const describedBy = [field?.describedBy, inputProps["aria-describedby"]]
    .filter(Boolean)
    .join(" ");
  return (
    <SliderBase
      {...variantProps}
      dir={dir}
      inside={field?.inside}
      limits={limits}
      start={0}
      end={ratio}
      marks={marks}
      track={track}
      fill={fill}
      thumb={thumb}
    >
      <SliderInput
        {...inputProps}
        // The label of the field points at this id.
        id={field?.inputId ?? inputProps.id}
        aria-describedby={describedBy || undefined}
      />
    </SliderBase>
  );
}

/** The props that both inputs of a range must share go on `SliderRange`. */
interface SliderRangeInputProps extends Omit<
  NativeInputProps,
  "min" | "max" | "step" | "disabled"
> {}

export interface SliderRangeProps
  extends
    Omit<
      NativeInputProps,
      "value" | "defaultValue" | "onChange" | "name" | "id" | "ref" | "render"
    >,
    SliderPartsProps {
  /**
   * Props of the input for the lower value, such as `name`, `defaultValue`,
   * `value`, and `onChange`. Its default label is "Minimum".
   */
  start?: SliderRangeInputProps;
  /**
   * Props of the input for the higher value, such as `name`, `defaultValue`,
   * `value`, and `onChange`. Its default label is "Maximum".
   */
  end?: SliderRangeInputProps;
}

/**
 * Renders a slider with two thumbs, which are two native range inputs over one
 * track. A thumb stops at the other one, and both can have the same value. The
 * props of an input that both share, such as `min`, `max`, `step`, and
 * `disabled`, go on the component, and the ones of each input go in `start` and
 * `end`. Give each input a name with `aria-label`. In a `SliderField`, the
 * value of the field must be an array. Like `Slider`, it has marks by default
 * with 20 steps or fewer.
 * @example
 * <SliderRange
 *   max={600}
 *   start={{ "aria-label": "Lowest price", name: "min", defaultValue: 120 }}
 *   end={{ "aria-label": "Highest price", name: "max", defaultValue: 480 }}
 * />
 * @example
 * <SliderField max={600} defaultValue={[120, 480]}>
 *   <SliderLabel>Price</SliderLabel>
 *   <SliderValue />
 *   <SliderRange />
 * </SliderField>
 */
export function SliderRange({
  dir,
  marks,
  track,
  fill,
  thumb,
  start: startProps,
  end: endProps,
  ...props
}: SliderRangeProps) {
  const [variantProps, rest] = splitProps(props, slider);
  const { min, max } = getSliderLimits(rest);
  const start = useSliderInput({
    index: 0,
    initialValue: min,
    props: { ...rest, ...startProps },
    limitInput: (input) => {
      const other = end.inputRef.current;
      if (!other) return;
      if (input.valueAsNumber <= other.valueAsNumber) return;
      input.value = other.value;
    },
  });
  const end = useSliderInput({
    index: 1,
    initialValue: max,
    props: { ...rest, ...endProps },
    limitInput: (input) => {
      const other = start.inputRef.current;
      if (!other) return;
      if (input.valueAsNumber >= other.valueAsNumber) return;
      input.value = other.value;
    },
  });
  const { field } = start;
  if (field && field.values.length < 2) {
    throw new Error("SliderRange needs an array as the value of its field");
  }
  return (
    <SliderBase
      {...variantProps}
      range
      dir={dir}
      inside={field?.inside}
      limits={start.limits}
      start={start.ratio}
      end={end.ratio}
      marks={marks}
      track={track}
      fill={fill}
      thumb={thumb}
    >
      <SliderInput
        aria-label="Minimum"
        {...start.inputProps}
        id={field?.inputId ?? start.inputProps.id}
        $thumb="start"
      />
      <SliderInput aria-label="Maximum" {...end.inputProps} $thumb="end" />
    </SliderBase>
  );
}

export interface SliderTrackProps
  extends
    ak.RoleProps<"div">,
    Omit<VariantProps<typeof sliderTrack>, "$inside"> {}

/**
 * Renders the track of a slider, which holds its fill. Track props, such as
 * `$thickness`, go through the `track` prop of `Slider`.
 * @example
 * <Slider aria-label="Tracking" track={{ $thickness: 1 }} />
 * @example
 * // The track gets higher toward the maximum.
 * <Slider aria-label="Volume" track={{ $shape: "wedge" }} />
 */
export function SliderTrack(props: SliderTrackProps) {
  const [variantProps, rest] = splitProps(props, sliderTrack);
  const $inside = React.useContext(SliderContext)?.inside;
  return (
    <ak.Role {...sliderTrack.jsx({ ...variantProps, $inside })} {...rest} />
  );
}

export interface SliderFillProps
  extends ak.RoleProps<"div">, VariantProps<typeof sliderFill> {}

/**
 * Renders the filled part of a slider track, from its start to the thumb. To
 * change its color, set `$fill` on `Slider`, which also colors the parts that
 * match the fill. `$contrast` compares the fill with the surface behind the
 * slider, and not with the track. Use it with a `$filled` thumb, because a hole
 * and the text inside the track keep the plain color of `$fill`.
 * @example
 * <Slider aria-label="Volume" $fill="success" />
 */
export function SliderFill(props: SliderFillProps) {
  const [variantProps, rest] = splitProps(props, sliderFill);
  return <ak.Role {...sliderFill.jsx(variantProps)} {...rest} />;
}

export interface SliderThumbProps
  extends
    ak.RoleProps<"div">,
    Omit<VariantProps<typeof sliderThumb>, "$thumb" | "$inside"> {}

/**
 * Renders the thumb of a slider at the value of its input. The pointer goes
 * through it to the input. Set its size with `$thumbSize` and its shape with
 * `$thumbKind` on `Slider`, which also size the thumb of the input, so the
 * pointer sets the value under the drawn thumb.
 * @example
 * <Slider aria-label="Volume" $thumbSize={6} thumb={{ $hole: true }} />
 * @example
 * // A tall pin in the color of the fill, with a gap around it.
 * <Slider
 *   aria-label="Bass"
 *   $thumbKind="pin"
 *   fill={{ $contrast: true }}
 *   thumb={{ $split: true, $filled: true, $contrast: true }}
 * />
 */
export function SliderThumb(props: SliderThumbProps) {
  const [variantProps, rest] = splitProps(props, sliderThumb);
  const context = React.useContext(SliderContext);
  return (
    <ak.Role
      {...sliderThumb.jsx({
        ...variantProps,
        $inside: context?.inside,
        $thumb: context?.thumb,
      })}
      {...rest}
    />
  );
}

export interface SliderMarksProps
  extends
    Omit<ak.RoleProps<"div">, "children">,
    Omit<VariantProps<typeof sliderMarks>, "$labels"> {
  /**
   * The distance between two marks. It is the step of the slider by default.
   */
  step?: number;
  /**
   * The distance between two large marks, which have their value under them in
   * a ruler. The marks in the middle between them are a little longer.
   */
  majorStep?: number;
  /**
   * Returns the text under a large mark of a ruler, which is its value by
   * default. Return `null` for a mark without text.
   */
  label?: (value: number) => React.ReactNode;
}

/**
 * Renders the marks of a slider, as a ruler under its track or as dots in it.
 * They go through the `marks` prop of `Slider`, which shows a ruler by default
 * for 20 steps or fewer. Leave enough room for the lines: a hundred of them
 * need a slider of about 25rem. Dots fit a few steps in a track that is thicker
 * than they are.
 * @example
 * <Slider
 *   aria-label="Length"
 *   max={10}
 *   step={0.1}
 *   marks={{ majorStep: 1, label: (value) => `${value} cm` }}
 * />
 * @example
 * <Slider
 *   aria-label="Effort"
 *   max={5}
 *   $thumbSize={4.5}
 *   track={{ $thickness: 6 }}
 *   marks={{ $kind: "dots" }}
 * />
 */
export function SliderMarks({
  step,
  majorStep,
  label = String,
  ...props
}: SliderMarksProps) {
  const [variantProps, rest] = splitProps(props, sliderMarks);
  const context = React.useContext(SliderContext);
  if (!context) throw new Error("SliderMarks must be in a Slider");
  const { limits, start, end } = context;
  const defaultStep = limits.step === "any" ? 1 : limits.step;
  const marks = getSliderMarks(limits, step ?? defaultStep, majorStep);
  const hasLabels = variantProps.$kind !== "dots" && majorStep != null;
  return (
    <ak.Role
      aria-hidden
      {...sliderMarks.jsx({ ...variantProps, $labels: hasLabels })}
      {...rest}
    >
      {marks.map(({ value, ratio, size }) => (
        <span
          key={value}
          data-filled={(ratio >= start && ratio <= end) || undefined}
          {...sliderMark.jsx({ $value: ratio, $size: size })}
        >
          {hasLabels && size === "large" && (
            <span {...sliderMarkLabel.jsx()}>{label(value)}</span>
          )}
        </span>
      ))}
    </ak.Role>
  );
}

type SliderFieldValue = number | readonly number[];

/** Turns the literal types of a value into the types that it can change to. */
type SliderFieldState<V extends SliderFieldValue> = V extends number
  ? number
  : { -readonly [K in keyof V]: number };

function toValues(value: SliderFieldValue) {
  return typeof value === "number" ? [value] : value;
}

function roundValue(
  value: SliderFieldValue,
  limits: SliderLimits,
): SliderFieldValue {
  if (typeof value === "number") return getNearestSliderValue(value, limits);
  return value.map((item) => getNearestSliderValue(item, limits));
}

export interface SliderFieldProps<V extends SliderFieldValue = SliderFieldValue>
  extends
    Omit<ak.RoleProps<"div">, "defaultValue">,
    Omit<VariantProps<typeof sliderField>, "$value" | "$start"> {
  /** The value, or the start and the end of a range as an array. */
  value?: V;
  /**
   * The value at first, or the start and the end of a range as an array. It is
   * one value in the middle of the limits by default.
   */
  defaultValue?: V;
  // Only the value sets the type, so a field without one takes a number setter.
  /** Called with the new value, or with both values of a range. */
  setValue?: (value: NoInfer<SliderFieldState<V>>) => void;
  /** @default 0 */
  min?: number;
  /** @default 100 */
  max?: number;
  /** @default 1 */
  step?: number | "any";
  /** Disables the inputs of the field. */
  disabled?: boolean;
  /**
   * Formats the value for `SliderValue` and for screen readers: options of
   * `Intl.NumberFormat`, or a function.
   */
  format?: SliderFormat;
  /**
   * The locales of `format`. Set them when the server renders the page, so the
   * server and the browser write the same text.
   */
  locales?: Intl.LocalesArgument;
}

/**
 * Lays out a slider with its label and its value, and has the value and the
 * limits for all of them. A form reset brings back the `defaultValue`. With
 * `value` and `setValue`, set the value back in the `onReset` of the form. An
 * array makes a range, for a `SliderRange`. The label names the slider, and
 * with `format`, screen readers read the same text as people see.
 * @example
 * <SliderField
 *   defaultValue={60}
 *   format={{ style: "unit", unit: "percent" }}
 * >
 *   <SliderLabel>Opacity</SliderLabel>
 *   <SliderValue />
 *   <Slider />
 * </SliderField>
 * @example
 * // The label and the value inside a green fill. The text takes its color from
 * // the field, so set $fill here and not on the slider.
 * <SliderField $inside $fill="success" defaultValue={60}>
 *   <SliderLabel>Opacity</SliderLabel>
 *   <SliderValue />
 *   <Slider />
 * </SliderField>
 */
export function SliderField<V extends SliderFieldValue = number>({
  value: valueProp,
  defaultValue,
  setValue: setValueProp,
  min,
  max,
  step,
  disabled,
  format,
  locales,
  ...props
}: SliderFieldProps<V>) {
  const [variantProps, rest] = splitProps(props, sliderField);
  const limits = getSliderLimits({ min, max, step });
  const [state, setState] = React.useState<SliderFieldValue>(
    () => defaultValue ?? getSliderValueAt(0.5, limits),
  );
  const value = roundValue(valueProp ?? state, limits);
  const values = toValues(value);
  // A parent that has the value also resets it.
  const controlled = valueProp !== undefined;
  const resetValue = controlled
    ? value
    : roundValue(defaultValue ?? getSliderValueAt(0.5, limits), limits);
  const range = values.length > 1;
  const inside = !!variantProps.$inside;
  const inputId = React.useId();
  const labelId = React.useId();
  const { describedBy, context } = useDescribedBy(rest["aria-describedby"]);

  const setValue = (next: SliderFieldValue) => {
    setState(next);
    // The new value has the shape of the value prop, so an array for an array.
    setValueProp?.(next as SliderFieldState<V>);
  };

  const [first = 0, last = first] = values;
  const field: SliderFieldContextValue = {
    values,
    resetValues: toValues(resetValue),
    limits,
    disabled,
    inside,
    inputId,
    labelId,
    describedBy,
    text: formatSliderValues(
      values,
      format ?? getDefaultSliderFormat(limits),
      locales,
    ),
    formatValue:
      format && ((item) => formatSliderValues([item], format, locales)),
    setValueAt: (index, next) => {
      if (typeof value === "number") return setValue(next);
      setValue(value.map((item, i) => (i === index ? next : item)));
    },
    reset: () => {
      if (controlled) return;
      setValue(resetValue);
    },
  };

  return (
    <SliderFieldContext.Provider value={field}>
      <DescriptionContext.Provider value={context}>
        <ak.Role
          // The label names the group, and each input has a name of its own.
          role={range ? "group" : undefined}
          aria-labelledby={range ? labelId : undefined}
          {...sliderField.jsx({
            ...variantProps,
            $value: getSliderRatio(last, limits),
            $start: range ? getSliderRatio(first, limits) : undefined,
          })}
          {...rest}
          // Without a range, the field has no role, and the slider takes it.
          aria-describedby={range ? describedBy : undefined}
        />
      </DescriptionContext.Provider>
    </SliderFieldContext.Provider>
  );
}

export interface SliderLabelProps
  extends
    Omit<ak.RoleProps<"label">, "id" | "htmlFor">,
    Omit<VariantProps<typeof sliderLabel>, "$inside"> {}

/**
 * The visible label of a slider in a `SliderField`. A press on it moves focus
 * to the slider. In a range, it names the group of the two inputs.
 * @example
 * <SliderField>
 *   <SliderLabel>Opacity</SliderLabel>
 *   <Slider />
 * </SliderField>
 */
export function SliderLabel(props: SliderLabelProps) {
  const [variantProps, rest] = splitProps(props, sliderLabel);
  const { inside, inputId, labelId } = useSliderFieldContext("SliderLabel");
  return (
    <ak.Role.label
      {...sliderLabel.jsx({ ...variantProps, $inside: inside })}
      {...rest}
      id={labelId}
      htmlFor={inputId}
    />
  );
}

export interface SliderValueProps
  extends
    Omit<ak.RoleProps<"span">, "children">,
    Omit<VariantProps<typeof sliderValue>, "$inside"> {
  /**
   * Text in place of the formatted value, or a function that gets the value, or
   * both values of a range, in an array. Screen readers do not read this text,
   * so set `format` on the field for text that adds a meaning.
   */
  children?: React.ReactNode | ((values: readonly number[]) => React.ReactNode);
}

/**
 * The value of a slider in a `SliderField`, such as `60%`, or `$120 – $480` for
 * a range. Set `format` on the field to change the text. It is hidden from
 * assistive technology, because the slider has the formatted value too.
 * @example
 * <SliderField defaultValue={8} format={(value) => `${value}px`}>
 *   <SliderLabel>Radius</SliderLabel>
 *   <SliderValue />
 *   <Slider />
 * </SliderField>
 * @example
 * <SliderValue>{([from, to]) => `${from} to ${to} dollars`}</SliderValue>
 */
export function SliderValue({ children, ...props }: SliderValueProps) {
  const [variantProps, rest] = splitProps(props, sliderValue);
  const { inside, text, values } = useSliderFieldContext("SliderValue");
  const content = typeof children === "function" ? children(values) : children;
  return (
    <ak.Role.span
      aria-hidden
      {...sliderValue.jsx({ ...variantProps, $inside: inside })}
      {...rest}
    >
      {content ?? text}
    </ak.Role.span>
  );
}

export interface SliderValueInputProps
  extends
    Omit<ak.FocusableProps<"input">, "value" | "defaultValue" | "type">,
    Omit<VariantProps<typeof sliderValueInput>, "$disabled"> {
  /** The value of a range that the input changes. */
  thumb?: SliderThumbName;
}

/**
 * A number input for the value of a slider in a `SliderField`, in place of
 * `SliderValue`. It grows with its number. The slider follows each number that
 * it can have, and when people leave the input or press Enter, another number
 * becomes the nearest one. Put it in an `InputGroup` to add a unit or buttons.
 * It has no place inside the track, so do not use it in an `$inside` field.
 * @example
 * <SliderField defaultValue={12} max={40}>
 *   <SliderLabel>Blur</SliderLabel>
 *   <SliderValueInput />
 *   <Slider />
 * </SliderField>
 */
export function SliderValueInput({
  ref,
  thumb = "start",
  render,
  onChange,
  onBlur,
  onKeyDown,
  ...props
}: SliderValueInputProps) {
  const [variantProps, rest] = splitProps(props, sliderValueInput);
  const field = useSliderFieldContext("SliderValueInput");
  const { values, limits, labelId } = field;
  // The text while people type, which can be a number that the slider can't
  // have, such as the first digit of a longer number.
  const [draft, setDraft] = React.useState<string | null>(null);
  const index = thumb === "end" ? 1 : 0;
  const value = values[index];
  const range = values.length > 1;
  const min = index === 1 ? (values[0] ?? limits.min) : limits.min;
  const max = range && index === 0 ? (values[1] ?? limits.max) : limits.max;

  const inputRef = React.useRef<HTMLInputElement>(null);
  const mergedRef = useMergeRefs(ref, inputRef);

  useFormReset(inputRef, field.resetValues[index], () => {
    // Without this, the input would keep the text, and set it again on blur.
    setDraft(null);
  });

  // The text is old when the value changes for another reason, such as a
  // shortcut of the app.
  const lastRef = React.useRef({ draft, value });
  useSafeLayoutEffect(() => {
    const last = lastRef.current;
    lastRef.current = { draft, value };
    if (draft !== last.draft) return;
    if (value !== last.value) {
      setDraft(null);
    }
  }, [draft, value]);

  // React keeps the text that people typed before hydration, and the draft does
  // not have it.
  useSafeLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    if (draft != null) return;
    if (value == null) return;
    if (input.valueAsNumber === value) return;
    input.value = `${value}`;
  }, [draft, value]);

  const getValue = (input: HTMLInputElement) => {
    if (Number.isNaN(input.valueAsNumber)) return;
    const inRange = Math.min(max, Math.max(min, input.valueAsNumber));
    return getNearestSliderValue(inRange, limits);
  };

  const commit = (input: HTMLInputElement) => {
    if (draft == null) return;
    setDraft(null);
    const next = getValue(input);
    if (next == null) return;
    if (next === value) return;
    field.setValueAt(index, next);
  };

  const rangeLabel = thumb === "end" ? "Maximum" : "Minimum";
  const inputProps: ak.FocusableProps<"input"> = {
    "aria-label": range ? rangeLabel : undefined,
    "aria-labelledby": range || rest["aria-label"] ? undefined : labelId,
    disabled: field.disabled,
    ...sliderValueInput.jsx(variantProps),
    ...rest,
    ref: mergedRef,
    type: "number",
    // Not the other value of a range. When a form resets and submits in one
    // task, that limit would still be the old one and stop the submit.
    min: limits.min,
    max: limits.max,
    step: limits.step,
    value: draft ?? value ?? "",
    onChange: (event) => {
      onChange?.(event);
      const input = event.currentTarget;
      const next = getValue(input);
      // A step can pass the other value of a range, which is not a native
      // limit.
      if (next != null && isNumberInputStep(event.nativeEvent)) {
        setDraft(null);
        if (next === value) return;
        field.setValueAt(index, next);
        return;
      }
      setDraft(input.value);
      if (next == null) return;
      if (next !== input.valueAsNumber) return;
      field.setValueAt(index, next);
    },
    onBlur: (event) => {
      onBlur?.(event);
      commit(event.currentTarget);
    },
    onKeyDown: (event) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      if (event.key !== "Enter") return;
      commit(event.currentTarget);
    },
  };
  return <ak.Focusable render={render ?? <input />} {...inputProps} />;
}

export interface SliderDescriptionProps
  extends ak.RoleProps<"p">, VariantProps<typeof sliderDescription> {}

/**
 * Hint text under a slider in a `SliderField`. It is the accessible description
 * of the slider.
 * @example
 * <SliderField>
 *   <SliderLabel>Quality</SliderLabel>
 *   <Slider />
 *   <SliderDescription>A higher quality makes a larger file.</SliderDescription>
 * </SliderField>
 */
export function SliderDescription(props: SliderDescriptionProps) {
  const [variantProps, rest] = splitProps(props, sliderDescription);
  const { id } = useDescription(rest.id);
  return (
    <ak.Role.p {...sliderDescription.jsx(variantProps)} {...rest} id={id} />
  );
}
