/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/slider.ariakit.react";
import {
  Slider,
  SliderDescription,
  SliderField,
  SliderFill,
  SliderLabel,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSize } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "SliderField",
    side: "end",
    at: 0.85,
    text: "Holds the value, and puts the texts around the slider. Without texts, leave it out.",
    props: [
      { name: "defaultValue", text: "The value at first." },
      { name: "setValue", text: "Runs when the value changes." },
      { name: "min", text: "The lowest value, 0 by default." },
      { name: "max", text: "The highest value, 100 by default." },
      { name: "format", text: "Adds a unit, also for screen readers." },
      { name: "$inside", text: "Puts the label and the value in the track." },
    ],
  },
  {
    name: "SliderLabel",
    side: "start",
    text: "Names the slider. A click on it moves the focus there.",
  },
  {
    name: "SliderValue",
    side: "end",
    text: "Shows the value with its unit.",
  },
  {
    name: "Slider",
    side: "end",
    text: "A range input over the drawn parts, so the keyboard and touch work as people know them.",
    props: [
      {
        name: "$thumbSize",
        text: "How large the thumb is.",
        mark: (boxes) => getSize(boxes.SliderThumb, "y"),
      },
      { name: "$thumbKind", text: "The shape of the thumb: round or pin." },
      { name: "$fill", text: "The color of the fill." },
      {
        name: "marks",
        text: "Lines or dots for the steps. Lines show by default for 20 steps or fewer.",
      },
      { name: "track", text: "Props for the SliderTrack." },
      { name: "thumb", text: "Props for the SliderThumb." },
    ],
  },
  {
    name: "SliderTrack",
    side: "start",
    at: 0.75,
    text: "The line that the thumb moves on.",
    props: [
      {
        name: "$thickness",
        text: "How high the track is.",
        mark: (boxes) => getSize(boxes.SliderTrack, "y"),
      },
      { name: "$shape", text: "A pill, or a wedge for a volume." },
    ],
  },
  {
    name: "SliderFill",
    side: "start",
    at: 0.25,
    text: "The part of the track up to the thumb.",
  },
  {
    name: "SliderThumb",
    side: "top",
    text: "Shows where the value is. The pointer goes through it to the input.",
    props: [
      { name: "$hole", text: "Draws a hole in the color of the fill." },
      { name: "$split", text: "Draws a gap between it and the track." },
    ],
  },
  {
    name: "SliderDescription",
    side: "start",
    text: "A hint. Screen readers say it with the slider.",
  },
];

export default function SliderAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a slider"
      parts={parts}
      defaultPart="Slider"
      width={288}
    >
      <SliderField
        data-part="SliderField"
        defaultValue={60}
        format={{ style: "unit", unit: "percent" }}
        locales="en-US"
      >
        <SliderLabel data-part="SliderLabel">Opacity</SliderLabel>
        <SliderValue data-part="SliderValue" />
        <Slider
          data-part="Slider"
          track={<SliderTrack data-part="SliderTrack" />}
          fill={<SliderFill data-part="SliderFill" />}
          thumb={<SliderThumb data-part="SliderThumb" />}
        />
        <SliderDescription data-part="SliderDescription">
          Also for the shadow
        </SliderDescription>
      </SliderField>
    </Anatomy>
  );
}
