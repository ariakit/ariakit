/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import {
  radio,
  radioField,
  radioGroup,
  radioGroupLabel,
} from "@ariakit/ui/styles/radio";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "RadioProvider",
    side: "end",
    at: 0.15,
    provider: true,
    text: "Holds the value of the selected radio.",
    props: [
      { name: "value", text: "The value, when your code keeps it." },
      { name: "setValue", text: "Runs when people select another radio." },
      { name: "defaultValue", text: "The radio that is selected at first." },
    ],
  },
  {
    name: "RadioGroup",
    side: "end",
    at: 0.6,
    text: "Groups the radios. The Tab key goes to it once, and the arrow keys move between the radios.",
  },
  {
    name: "RadioGroupLabel",
    side: "start",
    text: "Names the group for screen readers.",
  },
  {
    name: "Radio",
    side: "start",
    text: "One option. Put it in a label element with its text, so a click on the text works too.",
    props: [
      { name: "value", text: "What the provider gets when it’s selected." },
      { name: "disabled", text: "People can’t select it." },
    ],
  },
];

const fruits = ["Apple", "Orange", "Watermelon"];

export default function RadioAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a radio group"
      parts={parts}
      defaultPart="Radio"
      width={208}
    >
      <ak.RadioProvider defaultValue="Apple">
        <ak.RadioGroup data-part="RadioGroup" {...radioGroup.jsx()}>
          <ak.RadioGroupLabel
            data-part="RadioGroupLabel"
            {...radioGroupLabel.jsx()}
          >
            Favorite fruit
          </ak.RadioGroupLabel>
          {fruits.map((fruit) => (
            <label key={fruit} {...radioField.jsx()}>
              <ak.Radio
                value={fruit}
                data-part={fruit === "Orange" ? "Radio" : undefined}
                {...radio.jsx()}
              />{" "}
              {fruit}
            </label>
          ))}
        </ak.RadioGroup>
      </ak.RadioProvider>
    </Anatomy>
  );
}
