/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/radio.ariakit.react";
import {
  RadioDescription,
  RadioField,
  RadioGroup,
  RadioGroupLabel,
  RadioLabel,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "RadioGroup",
    side: "end",
    at: 0.08,
    text: "Holds the value, and groups the radios for the keyboard and for screen readers.",
    props: [
      { name: "defaultValue", text: "The radio that is selected at first." },
      { name: "value", text: "The value, when your code keeps it." },
      { name: "setValue", text: "Runs when people select another radio." },
      { name: "label", text: "Adds the RadioGroupLabel." },
      {
        name: "$gap",
        text: "The space between the label and the radios.",
        mark: (boxes) => getSpaceBelow(boxes.RadioGroupLabel, boxes.RadioList),
      },
    ],
  },
  {
    name: "RadioGroupLabel",
    side: "start",
    content: true,
    text: "Names the group, also for screen readers.",
  },
  {
    name: "RadioList",
    side: "end",
    at: 0.9,
    text: "Stacks the radios, closer to each other than to the label of the group.",
    props: [{ name: "$gap", text: "The space between two radios." }],
  },
  {
    name: "RadioField",
    side: "start",
    closest: "label",
    text: "A radio with its text in one label, so a click on the text works too. Its props go to the radio.",
    props: [
      { name: "value", text: "What the group gets when it’s selected." },
      { name: "disabled", text: "People can’t select it." },
    ],
  },
  {
    name: "RadioLabel",
    side: "end",
    text: "The text. Without a description, put the text in the field.",
  },
  {
    name: "RadioDescription",
    side: "end",
    text: "A hint about this radio. Screen readers say it after the name.",
  },
];

export default function RadioFieldAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a group of radio fields"
      parts={parts}
      defaultPart="RadioField"
      width={240}
    >
      <RadioGroup
        data-part="RadioGroup"
        defaultValue="newest"
        label={
          <RadioGroupLabel data-part="RadioGroupLabel">
            Sort comments by
          </RadioGroupLabel>
        }
      >
        <RadioList data-part="RadioList">
          <RadioField data-part="RadioField" value="newest">
            <RadioLabel data-part="RadioLabel">Newest first</RadioLabel>
            <RadioDescription data-part="RadioDescription">
              Shows what you missed
            </RadioDescription>
          </RadioField>
          <RadioField value="oldest">Oldest first</RadioField>
          <RadioField value="top">Top comments</RadioField>
        </RadioList>
      </RadioGroup>
    </Anatomy>
  );
}
