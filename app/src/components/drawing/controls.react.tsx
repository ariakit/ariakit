/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  CheckboxField,
  CheckboxLabel,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { Slider } from "@ariakit/ui/components/slider.ariakit.react";
import { useId } from "react";

export interface RangeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** The values at which something changes, marked under the track. */
  stops?: number[];
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

/** The size of the thumb, whose center goes from one end to the other. */
const THUMB = "0.875rem";

/** A thin slider with its label and its value on one line above it. */
export function Range({
  label,
  value,
  min,
  max,
  step,
  stops = [],
  format = String,
  onChange,
}: RangeProps) {
  const id = useId();
  // The value keeps room for the one at either end. Otherwise, a shorter value
  // can give the label room for one line less, which moves the slider.
  const valueLength = Math.max(format(min).length, format(max).length);
  return (
    // Next to a taller control, the track stays right under the label.
    <div className="grid min-w-44 flex-1 content-start gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm leading-5">
        <span id={id}>{label}</span>
        <span
          aria-hidden
          className="ak-ink-70 text-end font-mono text-xs tabular-nums"
          style={{ minWidth: `${valueLength}ch` }}
        >
          {format(value)}
        </span>
      </div>
      <Slider
        aria-labelledby={id}
        aria-valuetext={format(value)}
        $thumbSize={THUMB}
        track={{ $thickness: 0.5 }}
        // The stops have their own marks, which the ones of the steps would
        // hide.
        marks={stops.length > 0 ? false : undefined}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
      {stops.length > 0 && (
        <div aria-hidden className="relative h-5">
          {stops.map((stop) => (
            <span
              key={stop}
              className="ak-ink-60 absolute top-0 grid w-0 justify-center justify-items-center font-mono text-[0.6875rem] leading-4"
              style={{
                left: `calc(${THUMB} / 2 + (100% - ${THUMB}) * ${(stop - min) / (max - min)})`,
              }}
            >
              <span className="h-1 w-px bg-current" />
              {stop}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** One of a few options, as segments. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: ChoiceProps<T>) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      setValue={(next) => {
        const option = options.find((option) => option.value === next);
        if (option) onChange(option.value);
      }}
      $kind="segmented"
      $size="sm"
    >
      {options.map((option) => (
        <RadioCard key={option.value} value={option.value} $kind="segmented">
          <RadioCardLabel>{option.label}</RadioCardLabel>
        </RadioCard>
      ))}
      <Glider />
    </RadioGroup>
  );
}

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, checked, onChange }: SwitchProps) {
  return (
    <CheckboxField
      $mark="switch"
      checked={checked}
      onChange={(event) => onChange(event.currentTarget.checked)}
      // The whole field toggles the switch, so it takes only the width of the
      // switch and its label, also in a grid.
      className="w-fit text-sm"
    >
      <CheckboxLabel>{label}</CheckboxLabel>
    </CheckboxField>
  );
}
