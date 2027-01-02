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
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
} from "@ariakit/ui/styles/checkbox";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "Group",
    side: "end",
    at: 0.5,
    text: "Groups checkboxes that belong together. One checkbox doesn’t need it.",
  },
  {
    name: "GroupLabel",
    side: "start",
    text: "Names the group for screen readers.",
  },
  {
    name: "CheckboxProvider",
    side: "end",
    at: 0.15,
    provider: true,
    text: "Holds one list with the values of all checked checkboxes.",
    props: [
      { name: "value", text: "The list, when your code keeps it." },
      { name: "setValue", text: "Runs when the list changes." },
      { name: "defaultValue", text: "The values that are checked at first." },
    ],
  },
  {
    name: "Checkbox",
    side: "start",
    text: "The checkbox. Put it in a label element with its text, so a click on the text works too.",
    props: [
      { name: "value", text: "What it adds to the list of the provider." },
      {
        name: "checked",
        text: "The state without a provider: true, false, or “mixed” for partly checked.",
      },
      { name: "onChange", text: "Runs when people check or uncheck it." },
    ],
  },
];

const fruits = ["Apple", "Orange", "Mango"];

export default function CheckboxAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a group of checkboxes"
      parts={parts}
      defaultPart="Checkbox"
      width={208}
    >
      <ak.Group data-part="Group" {...checkboxGroup.jsx()}>
        <ak.GroupLabel data-part="GroupLabel" {...checkboxGroupLabel.jsx()}>
          Your favorite fruits
        </ak.GroupLabel>
        <ak.CheckboxProvider defaultValue={["Apple"]}>
          {fruits.map((fruit) => (
            <label key={fruit} {...checkboxField.jsx()}>
              <ak.Checkbox
                value={fruit}
                data-part={fruit === "Orange" ? "Checkbox" : undefined}
                {...checkbox.jsx()}
              />{" "}
              {fruit}
            </label>
          ))}
        </ak.CheckboxProvider>
      </ak.Group>
    </Anatomy>
  );
}
