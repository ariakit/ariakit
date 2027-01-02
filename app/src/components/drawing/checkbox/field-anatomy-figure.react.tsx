/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/checkbox.ariakit.react";
import {
  CheckboxDescription,
  CheckboxField,
  CheckboxGroup,
  CheckboxGroupDescription,
  CheckboxGroupLabel,
  CheckboxLabel,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "CheckboxGroup",
    side: "end",
    at: 0.08,
    text: "Groups checkboxes that belong together. One checkbox doesn’t need it.",
    props: [
      { name: "label", text: "Adds the CheckboxGroupLabel." },
      { name: "description", text: "Adds the CheckboxGroupDescription." },
      {
        name: "$gap",
        text: "The space between the texts and the checkboxes.",
        mark: (boxes) => {
          return getSpaceBelow(
            boxes.CheckboxGroupDescription,
            boxes.CheckboxList,
          );
        },
      },
    ],
  },
  {
    name: "CheckboxGroupLabel",
    side: "start",
    content: true,
    text: "Names the group, also for screen readers.",
  },
  {
    name: "CheckboxGroupDescription",
    side: "start",
    text: "A hint about all checkboxes of the group.",
  },
  {
    name: "CheckboxList",
    side: "end",
    at: 0.9,
    text: "Stacks the checkboxes, closer to each other than to the texts of the group.",
    props: [{ name: "$gap", text: "The space between two checkboxes." }],
  },
  {
    name: "CheckboxField",
    side: "start",
    closest: "label",
    text: "A checkbox with its text in one label, so a click on the text works too. Its props go to the checkbox.",
    props: [
      { name: "name", text: "The name of the value in a form." },
      { name: "value", text: "What the form sends when it’s checked." },
      { name: "defaultChecked", text: "Whether it’s checked at first." },
      { name: "$mark", text: "The look: a check, or a switch." },
    ],
  },
  {
    name: "CheckboxLabel",
    side: "end",
    text: "The text. Without a description, put the text in the field.",
  },
  {
    name: "CheckboxDescription",
    side: "end",
    text: "A hint about this checkbox. Screen readers say it after the name.",
  },
];

export default function CheckboxFieldAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a group of checkbox fields"
      parts={parts}
      defaultPart="CheckboxField"
      width={240}
    >
      <CheckboxGroup
        data-part="CheckboxGroup"
        label={
          <CheckboxGroupLabel data-part="CheckboxGroupLabel">
            Notifications
          </CheckboxGroupLabel>
        }
        description={
          <CheckboxGroupDescription data-part="CheckboxGroupDescription">
            You get them by email
          </CheckboxGroupDescription>
        }
      >
        <CheckboxList data-part="CheckboxList">
          <CheckboxField data-part="CheckboxField" defaultChecked>
            <CheckboxLabel data-part="CheckboxLabel">Comments</CheckboxLabel>
            <CheckboxDescription data-part="CheckboxDescription">
              When somebody answers you
            </CheckboxDescription>
          </CheckboxField>
          <CheckboxField>Weekly summary</CheckboxField>
        </CheckboxList>
      </CheckboxGroup>
    </Anatomy>
  );
}
