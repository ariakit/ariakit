/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  Slider,
  SliderDescription,
  SliderField,
  SliderLabel,
  SliderRange,
  SliderThumb,
  SliderValue,
  SliderValueInput,
} from "@ariakit/ui/components/slider.ariakit.react";
import type { ChangeEvent } from "react";
import { useId, useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const RADII = ["sm", "md", "lg", "xl"];

const percent = { style: "unit", unit: "percent" } as const;

const dollars = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
} as const;

function SliderRadius() {
  const labelId = useId();
  const [radius, setRadius] = useState(2);
  return (
    <div className="grid gap-2">
      <div className="flex justify-between gap-2 text-sm">
        <span id={labelId}>Radius</span>
        <output>{RADII[radius]}</output>
      </div>
      <Slider
        aria-labelledby={labelId}
        min={0}
        max={RADII.length - 1}
        value={radius}
        onChange={(event) => setRadius(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}

// The parent keeps the value at 80 or less, so the input goes back to 80 after
// a change above it.
export function SliderLimit() {
  const [volume, setVolume] = useState(60);
  return (
    <div className="grid gap-2">
      <output className="text-sm">Volume {volume}</output>
      <Slider
        aria-label="Limited volume"
        value={volume}
        onChange={(event) =>
          setVolume(Math.min(80, event.currentTarget.valueAsNumber))
        }
      />
    </div>
  );
}

function SliderNumberField() {
  const [opacity, setOpacity] = useState(40);
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.valueAsNumber;
    if (Number.isNaN(value)) return;
    setOpacity(Math.min(100, Math.max(0, value)));
  };
  return (
    <div className="flex items-center gap-3">
      <Input
        aria-label="Opacity percent"
        type="number"
        min={0}
        max={100}
        value={opacity}
        onChange={onChange}
        className="w-20 flex-none"
      />
      <Slider aria-label="Opacity" value={opacity} onChange={onChange} />
    </div>
  );
}

function snapToMiddle(input: HTMLInputElement) {
  if (Math.abs(input.valueAsNumber - 50) > 10) return;
  input.value = "50";
}

function SliderForm() {
  const [savedValue, setSavedValue] = useState(20);
  const [submitted, setSubmitted] = useState<string>();
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const brightness = new FormData(event.currentTarget).get("brightness");
        if (typeof brightness !== "string") return;
        setSubmitted(brightness);
      }}
    >
      <Slider
        aria-label="Brightness"
        name="brightness"
        defaultValue={savedValue}
      />
      <div className="flex items-center gap-3">
        <Button type="submit">Save</Button>
        <Button type="reset">Reset</Button>
        <Button type="button" onClick={() => setSavedValue(60)}>
          Load
        </Button>
        {submitted != null && <output>Saved {submitted}</output>}
      </div>
    </form>
  );
}

// The slider is outside the form, and the form attribute links it only after a
// button press, so the form that owns it changes after it mounts.
function SliderFormOwner() {
  const formId = useId();
  const [linked, setLinked] = useState(false);
  return (
    <div className="grid gap-3">
      <Slider
        aria-label="Contrast"
        defaultValue={30}
        form={linked ? formId : undefined}
      />
      <form id={formId} className="flex items-center gap-3">
        <Button type="button" onClick={() => setLinked(!linked)}>
          {linked ? "Unlink the slider" : "Link the slider"}
        </Button>
        <Button type="reset">Reset</Button>
      </form>
    </div>
  );
}

interface SliderRangeFormProps {
  /** Shows number inputs in place of the text of the values. */
  editable?: boolean;
}

function SliderRangeForm({ editable }: SliderRangeFormProps) {
  const [submitted, setSubmitted] = useState<string>();
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const min = data.get("min");
        const max = data.get("max");
        if (typeof min !== "string") return;
        if (typeof max !== "string") return;
        setSubmitted(`${min} to ${max}`);
      }}
    >
      <SliderField
        max={600}
        step={10}
        defaultValue={[120, 480]}
        format={dollars}
        locales="en-US"
      >
        <SliderLabel>Price</SliderLabel>
        {editable ? (
          <div className="flex items-center gap-2 text-sm">
            <SliderValueInput thumb="start" />
            to
            <SliderValueInput thumb="end" />
          </div>
        ) : (
          <SliderValue />
        )}
        <SliderRange start={{ name: "min" }} end={{ name: "max" }} />
        <SliderDescription>Per night, with taxes.</SliderDescription>
      </SliderField>
      <div className="flex items-center gap-3">
        <Button type="submit">Save</Button>
        <Button type="reset">Reset</Button>
        <Button
          type="button"
          onClick={(event) => {
            const { form } = event.currentTarget;
            form?.reset();
            form?.requestSubmit();
          }}
        >
          Reset and save
        </Button>
        {submitted != null && <output>Saved {submitted}</output>}
      </div>
    </form>
  );
}

// The slider can't have the default value of 9, and the state gets the array
// that the field has.
function SliderArrayForm() {
  const [text, setText] = useState("9");
  return (
    <form className="grid gap-3">
      <SliderField
        max={10}
        step={4}
        defaultValue={[9]}
        setValue={(values) => setText(values.map(String).join(", "))}
      >
        <SliderLabel>Quantity</SliderLabel>
        <SliderValue />
        <Slider name="quantity" />
      </SliderField>
      <div className="flex items-center gap-3">
        <Button type="reset">Reset</Button>
        <output>Last change {text}</output>
      </div>
    </form>
  );
}

// The first reset only asks, so the form keeps its value. Escape resets the
// form while the input still has the focus and its text.
function SliderResetForm() {
  const [asking, setAsking] = useState(false);
  return (
    <form
      className="grid gap-3"
      onReset={(event) => {
        if (!asking) {
          event.preventDefault();
        }
        setAsking(!asking);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.currentTarget.reset();
      }}
    >
      <SliderField defaultValue={20}>
        <SliderLabel>Sharpness</SliderLabel>
        <SliderValueInput />
        <Slider />
      </SliderField>
      <div className="flex items-center gap-3">
        <Button type="reset">Reset</Button>
        {asking && <output>Press again to lose your change</output>}
      </div>
    </form>
  );
}

// Escape resets the form while the input still has the focus and its text.
export function SliderValueInputForm() {
  return (
    <form
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.currentTarget.reset();
      }}
    >
      <SliderField min={10} defaultValue={20}>
        <SliderLabel>Grain</SliderLabel>
        <SliderValueInput />
        <Slider />
        <SliderDescription>Press Escape to start again.</SliderDescription>
      </SliderField>
    </form>
  );
}

// The state is a tuple, and the field gives its setter the same type.
function SliderLengthRange() {
  const [length, setLength] = useState<[number, number]>([20, 70]);
  return (
    <SliderField
      value={length}
      setValue={setLength}
      aria-describedby="length-warning"
    >
      <SliderLabel>Length</SliderLabel>
      <div className="flex items-center gap-2 text-sm">
        <SliderValueInput thumb="start" />
        to
        <SliderValueInput thumb="end" />
      </div>
      <SliderRange />
      <SliderDescription>In seconds.</SliderDescription>
      <p id="length-warning" className="text-sm">
        A long clip loads slowly.
      </p>
    </SliderField>
  );
}

// The parent keeps the value of the field at 80 or less.
function SliderFieldLimit() {
  const [speed, setSpeed] = useState(60);
  return (
    <SliderField
      value={speed}
      setValue={(value) => setSpeed(Math.min(80, value))}
    >
      <SliderLabel>Speed</SliderLabel>
      <SliderValue />
      <Slider aria-describedby="speed-limit" />
      <SliderDescription>In kilometers per hour.</SliderDescription>
      <p id="speed-limit" className="text-sm">
        The city sets the limit.
      </p>
    </SliderField>
  );
}

// The field has no value to take a type from, and it still takes the setter.
function SliderFieldMiddle() {
  const [tempo, setTempo] = useState(120);
  return (
    <div className="grid gap-2">
      <SliderField min={40} max={200} setValue={setTempo}>
        <SliderLabel>Tempo</SliderLabel>
        <SliderValue />
        <Slider />
      </SliderField>
      <output className="text-sm">{tempo} beats per minute</output>
    </div>
  );
}

// The value is one number or a range, and the field takes a setter for both.
function SliderFieldOneOrRange() {
  const [price, setPrice] = useState<number | [number, number]>(60);
  const isRange = typeof price !== "number";
  return (
    <div className="grid justify-items-start gap-3">
      <SliderField value={price} setValue={setPrice} className="w-full">
        <SliderLabel>Price</SliderLabel>
        <SliderValue />
        {isRange ? <SliderRange /> : <Slider />}
      </SliderField>
      <Button onClick={() => setPrice(isRange ? price[1] : [20, price])}>
        {isRange ? "Remove the lowest price" : "Add a lowest price"}
      </Button>
    </div>
  );
}

// The parent has the values, so it also sees that a thumb stops at the other.
function SliderRangeEvents() {
  const [hours, setHours] = useState([9, 17]);
  const [lastInput, setLastInput] = useState<number>();
  const [start = 0, end = 24] = hours;
  return (
    <div className="grid gap-2">
      <output className="text-sm">
        Open from {start} to {end}
      </output>
      <output className="text-sm">Last input {lastInput ?? "none"}</output>
      <SliderRange
        max={24}
        start={{
          "aria-label": "Opens",
          value: start,
          onInput: (event) => {
            setLastInput(event.currentTarget.valueAsNumber);
          },
          onChange: (event) => {
            setHours([event.currentTarget.valueAsNumber, end]);
          },
        }}
        end={{
          "aria-label": "Closes",
          value: end,
          onInput: (event) => {
            setLastInput(event.currentTarget.valueAsNumber);
          },
          onChange: (event) => {
            setHours([start, event.currentTarget.valueAsNumber]);
          },
        }}
      />
    </div>
  );
}

// Page Up and Page Down change the value while the input has the focus.
function SliderSteps() {
  const [copies, setCopies] = useState(4);
  const add = (count: number) => {
    setCopies(Math.min(10, Math.max(1, copies + count)));
  };
  return (
    <SliderField min={1} max={10} value={copies} setValue={setCopies}>
      <SliderLabel>Copies</SliderLabel>
      <InputGroup
        $p={1}
        $fitContent
        onKeyDown={(event) => {
          if (event.key === "PageUp") {
            event.preventDefault();
            add(3);
          } else if (event.key === "PageDown") {
            event.preventDefault();
            add(-3);
          }
        }}
      >
        <InputSlot>
          <Button aria-label="Fewer copies" onClick={() => add(-1)}>
            −
          </Button>
        </InputSlot>
        <SliderValueInput aria-label="Number of copies" />
        <InputSlot>
          <Button aria-label="More copies" onClick={() => add(1)}>
            +
          </Button>
        </InputSlot>
      </InputGroup>
      <Slider />
    </SliderField>
  );
}

export default function SliderExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="A native range input from 0 to 100 that starts in the middle, like the native control."
        stretch
        code={`
          <Slider aria-label="Volume" />
        `}
      >
        <Slider aria-label="Volume" />
      </Example>

      <Example
        title="Value"
        description="A controlled value with a visible label and a readout. The input rounds the value to the step, so the thumb stops on each radius."
        stretch
        code={`
          <Slider min={0} max={3} value={radius} onChange={...} />
        `}
      >
        <SliderRadius />
      </Example>

      <Example
        title="Limited value"
        description="The parent keeps the value at 80 or less. A drag past 80 leaves the thumb at 80, where the value is."
        stretch
        code={`
          <Slider value={volume} onChange={(event) => setVolume(Math.min(80, ...))} />
        `}
      >
        <SliderLimit />
      </Example>

      <Example
        title="Number field"
        description="A number field before the slider sets the same value. Focus on the field doesn't show a ring on the thumb."
        stretch
        code={`
          <Input type="number" value={opacity} onChange={...} />
          <Slider value={opacity} onChange={...} />
        `}
      >
        <SliderNumberField />
      </Example>

      <Example
        title="Form"
        description="The input goes in the form data, and a form reset moves the thumb back to the default value. Then the slider also follows a new default value."
        stretch
        code={`
          <Slider name="brightness" defaultValue={20} />
        `}
      >
        <SliderForm />
      </Example>

      <Example
        title="Form attribute"
        description="The form attribute links a slider outside the form. A reset moves the thumb back to the default value, also when the link changes after render."
        stretch
        code={`
          <Slider defaultValue={30} form={linked ? formId : undefined} />
          <form id={formId}>...</form>
        `}
      >
        <SliderFormOwner />
      </Example>

      <Example
        title="Snap"
        description="The app changes the input near the middle, and the thumb follows. A thumb of a range still stops at the other one."
        stretch
        code={`
          <Slider onInput={(event) => snapToMiddle(event.currentTarget)} />
        `}
      >
        <Slider
          aria-label="Pan"
          defaultValue={30}
          onInput={(event) => snapToMiddle(event.currentTarget)}
        />
        <SliderRange
          start={{
            "aria-label": "Snap start",
            defaultValue: 30,
            onInput: (event) => snapToMiddle(event.currentTarget),
          }}
          end={{ "aria-label": "Snap end", defaultValue: 45 }}
        />
      </Example>

      <Example
        title="Step"
        description="A fractional step. The thumb follows the rounded value."
        stretch
        code={`
          <Slider min={0} max={1} step={0.25} defaultValue={0.75} />
        `}
      >
        <Slider
          aria-label="Opacity"
          min={0}
          max={1}
          step={0.25}
          defaultValue={0.75}
        />
      </Example>

      <Example
        title="Right to left"
        description="In RTL, the minimum is on the right, for the input and the drawn parts."
        stretch
        code={`
          <Slider dir="rtl" defaultValue={25} />
        `}
      >
        <Slider aria-label="Balance" dir="rtl" defaultValue={25} />
      </Example>

      <Example
        title="Disabled"
        description="A disabled input fades the fill and the thumb, and the pointer can't move it."
        stretch
        code={`
          <Slider disabled defaultValue={60} />
        `}
      >
        <Slider aria-label="Locked level" disabled defaultValue={60} />
      </Example>

      <Example
        title="Custom parts"
        description="The track, fill, and thumb take props or elements, such as a thicker track with a success fill and thumb. A larger thumb size also sizes the thumb of the input."
        stretch
        code={`
          <Slider
            $thumbSize={8}
            $fill="success"
            track={{ $thickness: 3 }}
            thumb={<SliderThumb $layer="success" />}
          />
        `}
      >
        <Slider
          aria-label="Progress goal"
          defaultValue={70}
          $thumbSize={8}
          $fill="success"
          track={{ $thickness: 3 }}
          thumb={<SliderThumb $layer="success" />}
        />
      </Example>

      <Example
        title="Field"
        description="The field has the value and the limits. The label names the slider, and screen readers read the formatted value."
        stretch
        code={`
          <SliderField defaultValue={60} format={percent}>
            <SliderLabel>Opacity</SliderLabel>
            <SliderValue />
            <Slider />
            <SliderDescription>...</SliderDescription>
          </SliderField>
        `}
      >
        <SliderField defaultValue={60} format={percent} locales="en-US">
          <SliderLabel>Opacity</SliderLabel>
          <SliderValue />
          <Slider />
          <SliderDescription>Text stays readable from 40%.</SliderDescription>
        </SliderField>
      </Example>

      <Example
        title="Range"
        description="Two values in a form. The label names the group, and a reset moves both thumbs back."
        stretch
        code={`
          <SliderField defaultValue={[120, 480]} format={dollars}>
            <SliderRange start={{ name: "min" }} end={{ name: "max" }} />
          </SliderField>
        `}
      >
        <SliderRangeForm />
      </Example>

      <Example
        title="Editable range in a form"
        description="The form can submit right after a reset, when the browser still has the limits from before."
        stretch
        code={`
          <SliderField defaultValue={[120, 480]}>
            <SliderValueInput thumb="start" />
            <SliderValueInput thumb="end" />
            <SliderRange start={{ name: "min" }} end={{ name: "max" }} />
          </SliderField>
        `}
      >
        <SliderRangeForm editable />
      </Example>

      <Example
        title="Range stop"
        description="A thumb stops at the other one, and both can have the same value. Input and change events have the same value."
        stretch
        code={`
          <SliderRange start={{ value: start }} end={{ value: end }} />
        `}
      >
        <SliderRangeEvents />
      </Example>

      <Example
        title="Range steps"
        description="Both thumbs have the same steps from the minimum, so they can meet, also when a default value is between two steps."
        stretch
        code={`
          <SliderRange step={10} end={{ defaultValue: 45 }} />
        `}
      >
        <SliderRange
          step={10}
          start={{
            "aria-label": "Shortest",
            defaultValue: 20,
            className: "cursor-ew-resize",
          }}
          end={{
            "aria-label": "Longest",
            defaultValue: 45,
            className: "cursor-ew-resize",
          }}
        />
      </Example>

      <Example
        title="Range right to left"
        description="In RTL, the start thumb is on the right, and each half of the track moves its own thumb."
        stretch
        code={`
          <SliderRange dir="rtl" />
        `}
      >
        <SliderRange
          dir="rtl"
          start={{ "aria-label": "First day", defaultValue: 20 }}
          end={{ "aria-label": "Last day", defaultValue: 60 }}
        />
      </Example>

      <Example
        title="Left to right in RTL"
        description="Sliders with dir=ltr on a page that reads from right to left, such as in a media player."
        stretch
        code={`
          <div dir="rtl">
            <SliderRange dir="ltr" />
          </div>
        `}
      >
        <div dir="rtl" className="grid gap-4">
          <SliderRange
            dir="ltr"
            start={{ "aria-label": "Clip start", defaultValue: 20 }}
            end={{ "aria-label": "Clip end", defaultValue: 60 }}
          />
          <Slider
            aria-label="Player volume"
            dir="ltr"
            defaultValue={70}
            track={{ $shape: "wedge" }}
          />
          <SliderField $inside dir="ltr" defaultValue={12}>
            <SliderLabel>Playback</SliderLabel>
            <SliderValue />
            <Slider />
          </SliderField>
        </div>
      </Example>

      <Example
        title="Canceled reset"
        description="The first reset asks, and the slider and its input keep their value. Escape also resets."
        stretch
        code={`
          <form onReset={(event) => event.preventDefault()}>...</form>
        `}
      >
        <SliderResetForm />
      </Example>

      <Example
        title="Limited field"
        description="The parent limits the value of the field, and the thumb stays at the limit."
        stretch
        code={`
          <SliderField value={speed} setValue={setLimitedSpeed}>
        `}
      >
        <SliderFieldLimit />
      </Example>

      <Example
        title="Field without a value"
        description="The value starts in the middle of the limits, and the parent gets each new value."
        stretch
        code={`
          <SliderField min={40} max={200} setValue={setTempo}>
        `}
      >
        <SliderFieldMiddle />
      </Example>

      <Example
        title="Array with one value"
        description="The setter gets an array, like the default value, and a reset gives it a value that the slider can have."
        stretch
        code={`
          <SliderField max={10} step={4} defaultValue={[9]} setValue={setValues}>
        `}
      >
        <SliderArrayForm />
      </Example>

      <Example
        title="Calculated limits"
        description="Numbers with small errors in JavaScript: 19.99 times 100 is a little less than 1999, and a step of 1 / 24 has no last decimal. The input still has the value that people see."
        stretch
        code={`
          <SliderField max={19.99 * 100} defaultValue={19.99 * 100}>
          <SliderField max={10} step={1 / 24} defaultValue={10}>
        `}
      >
        <SliderField max={19.99 * 100} defaultValue={19.99 * 100}>
          <SliderLabel>Highest price</SliderLabel>
          <SliderValueInput />
          <Slider />
        </SliderField>
        <SliderField max={10} step={1 / 24} defaultValue={10}>
          <SliderLabel>Position</SliderLabel>
          <SliderValue />
          <Slider />
        </SliderField>
      </Example>

      <Example
        title="One value or a range"
        description="The button changes the value of the field between one number and a range."
        stretch
        code={`
          <SliderField value={price} setValue={setPrice}>
            {isRange ? <SliderRange /> : <Slider />}
          </SliderField>
        `}
      >
        <SliderFieldOneOrRange />
      </Example>

      <Example
        title="Value input"
        description="An input for the value grows with its number. A number that the slider can't have becomes the nearest one on blur."
        stretch
        code={`
          <InputGroup $p={1} $fitContent>
            <SliderValueInput />
            <InputSlot>px</InputSlot>
          </InputGroup>
        `}
      >
        <SliderField max={400} step={5} defaultValue={120}>
          <SliderLabel>Width</SliderLabel>
          <InputGroup $p={1} $fitContent>
            <SliderValueInput />
            <InputSlot>px</InputSlot>
          </InputGroup>
          <Slider />
        </SliderField>
      </Example>

      <Example
        title="Value input in a form"
        description="A form reset also takes back a number that a person has not finished."
        stretch
        code={`
          <SliderField min={10} defaultValue={20}>
            <SliderValueInput />
            <Slider />
          </SliderField>
        `}
      >
        <SliderValueInputForm />
      </Example>

      <Example
        title="Value inputs of a range"
        description="Each input changes one value, and it stops at the other value."
        stretch
        code={`
          <SliderValueInput thumb="start" />
          <SliderValueInput thumb="end" />
        `}
      >
        <SliderLengthRange />
      </Example>

      <Example
        title="Value buttons"
        description="Buttons next to the input change the value in steps. Page Up and Page Down in the input change it by 3."
        stretch
        code={`
          <InputGroup $p={1} $fitContent>
            <InputSlot><Button>−</Button></InputSlot>
            <SliderValueInput />
            <InputSlot><Button>+</Button></InputSlot>
          </InputGroup>
        `}
      >
        <SliderSteps />
      </Example>

      <Example
        title="Text inside"
        description="The label and the value are in the track, and their color changes where the fill ends. The handle shows on hover, press, and focus."
        stretch
        code={`
          <SliderField $inside>...</SliderField>
        `}
      >
        <div className="grid gap-3">
          <SliderField
            $inside
            defaultValue={60}
            format={percent}
            locales="en-US"
          >
            <SliderLabel>Saturation</SliderLabel>
            <SliderValue />
            <Slider />
          </SliderField>
          <SliderField
            $inside
            $fill="warning"
            defaultValue={12}
            format={percent}
            locales="en-US"
          >
            <SliderLabel>Contrast</SliderLabel>
            <SliderValue />
            <Slider />
          </SliderField>
          <SliderField
            $inside
            defaultValue={[20, 89]}
            format={percent}
            locales="en-US"
          >
            <SliderLabel>Between</SliderLabel>
            <SliderValue />
            <SliderRange />
          </SliderField>
          <SliderField
            $inside
            dir="rtl"
            defaultValue={16}
            format={percent}
            locales="en-US"
          >
            <SliderLabel>Right to left</SliderLabel>
            <SliderValue />
            <Slider />
          </SliderField>
          <SliderField
            $inside
            disabled
            defaultValue={30}
            format={percent}
            locales="en-US"
          >
            <SliderLabel>Not available</SliderLabel>
            <SliderValue />
            <Slider />
          </SliderField>
          <div className="grid grid-cols-2 gap-3">
            <SliderField $inside max={10} defaultValue={6}>
              <SliderLabel>Quality</SliderLabel>
              <SliderValue />
              <Slider />
            </SliderField>
            <SliderField $inside max={10} defaultValue={3}>
              <SliderLabel>Grain</SliderLabel>
              <SliderValue />
              <Slider />
              <SliderDescription>Adds noise to the image.</SliderDescription>
            </SliderField>
          </div>
        </div>
      </Example>

      <Example
        title="Thumbs"
        description="A tall pin, a hole in the color of the fill, a gap around the thumb, and a pin in the color of the fill."
        stretch
        code={`
          <Slider $thumbKind="pin" thumb={{ $hole: true, $split: true }} />
        `}
      >
        <div className="grid gap-4">
          <Slider aria-label="Pin" $thumbKind="pin" />
          <Slider
            aria-label="Hole"
            $fill="success"
            defaultValue={30}
            thumb={{ $hole: true }}
          />
          <Slider
            aria-label="Pin with a hole"
            $thumbKind="pin"
            thumb={{ $hole: true }}
          />
          <Slider aria-label="Split" thumb={{ $split: true }} />
          <SliderRange
            $thumbKind="pin"
            thumb={{ $hole: true, $split: true }}
            start={{ "aria-label": "Split pin start", defaultValue: 30 }}
            end={{ "aria-label": "Split pin end", defaultValue: 70 }}
          />
          <Slider
            aria-label="Filled pin"
            $thumbKind="pin"
            fill={{ $contrast: true }}
            thumb={{ $split: true, $filled: true, $contrast: true }}
          />
          <Slider
            aria-label="Filled pin with a light color"
            $fill="warning"
            $thumbKind="pin"
            fill={{ $contrast: true }}
            thumb={{ $split: true, $filled: true, $contrast: true }}
          />
          <Slider
            aria-label="Disabled filled pin"
            disabled
            $thumbKind="pin"
            fill={{ $contrast: true }}
            thumb={{ $split: true, $filled: true, $contrast: true }}
          />
        </div>
      </Example>

      <Example
        title="Tracks"
        description="A thumb inside a thick track, and a track that gets higher toward the maximum, also in RTL."
        stretch
        code={`
          <Slider $thumbSize={4.5} track={{ $thickness: 6 }} />
          <Slider track={{ $shape: "wedge" }} />
        `}
      >
        <div className="grid gap-4">
          <Slider
            aria-label="Thumb inside"
            defaultValue={0}
            $thumbSize={4.5}
            track={{ $thickness: 6 }}
          />
          <Slider
            aria-label="Wedge"
            defaultValue={70}
            thumb={{ $hole: true }}
            track={{ $shape: "wedge" }}
          />
          <Slider
            aria-label="Wedge in RTL"
            dir="rtl"
            defaultValue={30}
            $thumbKind="pin"
            thumb={{ $hole: true }}
            track={{ $shape: "wedge" }}
          />
        </div>
      </Example>

      <Example
        title="Marks"
        description="A ruler has long lines with numbers. Dots are in the track, and the filled ones take a color that is readable on the fill."
        stretch
        code={`
          <Slider marks={{ step: 0.5, majorStep: 1 }} />
          <Slider marks={{ $kind: "dots" }} />
        `}
      >
        <div className="grid gap-5">
          <Slider
            aria-label="Length"
            max={5}
            step={0.1}
            defaultValue={3.2}
            marks={{ majorStep: 1, label: (value) => `${value} cm` }}
          />
          <Slider
            aria-label="Length in RTL"
            dir="rtl"
            max={5}
            defaultValue={2}
            marks={{ step: 0.5, majorStep: 1 }}
          />
          <Slider
            aria-label="Effort"
            max={5}
            defaultValue={3}
            $thumbSize={4.5}
            track={{ $thickness: 6 }}
            marks={{ $kind: "dots" }}
          />
        </div>
      </Example>

      <Example
        title="Default marks"
        description="A slider with 20 steps or fewer has a line for each step. One with more steps, without steps, or with marks set to false has none."
        stretch
        code={`
          <Slider max={20} />
          <Slider max={21} />
          <Slider max={5} step="any" />
          <Slider max={5} marks={false} />
        `}
      >
        <div className="grid gap-5">
          <Slider aria-label="Few steps" max={20} />
          <Slider aria-label="Many steps" max={21} />
          <Slider aria-label="No steps" max={5} step="any" />
          <Slider aria-label="Marks turned off" max={5} marks={false} />
          <div className="flex gap-4">
            <Slider aria-label="Columns" min={1} max={12} />
            <Button onClick={() => {}}>Apply</Button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <SliderField>
              <SliderLabel>Opacity</SliderLabel>
              <Slider />
            </SliderField>
            <SliderField max={10}>
              <SliderLabel>Blur</SliderLabel>
              <Slider />
            </SliderField>
          </div>
        </div>
      </Example>

      <Example
        title="Disabled field"
        description="The field disables its inputs and fades its text."
        stretch
        code={`
          <SliderField disabled>...</SliderField>
        `}
      >
        <SliderField disabled defaultValue={[20, 60]} format={percent}>
          <SliderLabel>Locked range</SliderLabel>
          <SliderValue />
          <SliderRange thumb={{ $hole: true }} />
          <SliderDescription>Ask the owner to change it.</SliderDescription>
        </SliderField>
      </Example>
    </ExampleGrid>
  );
}
