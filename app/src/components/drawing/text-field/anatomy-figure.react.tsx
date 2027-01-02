/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/input.ariakit.react";
import {
  Input,
  InputDescription,
  InputError,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { IconMail } from "@tabler/icons-react";
import { useId } from "react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "InputField",
    side: "end",
    at: 0.08,
    text: "Puts the label above the input, and the texts below it. It doesn’t connect them, so use ids.",
    props: [{ name: "$orientation", text: "Puts the label beside the input." }],
  },
  {
    name: "InputLabel",
    side: "start",
    text: "Names the input. A click on it moves the focus there.",
    props: [{ name: "htmlFor", text: "The id of the input." }],
  },
  {
    name: "InputGroup",
    side: "start",
    at: 0.5,
    text: "One field around an input and its slots. Without slots, leave it out.",
    props: [
      { name: "$fitContent", text: "Makes the field as wide as its value." },
    ],
  },
  {
    name: "InputSlot",
    side: "top",
    text: "An icon, a unit, or a button beside the input.",
    props: [{ name: "$kind", text: "What is in it, such as a badge." }],
  },
  {
    name: "Input",
    side: "end",
    text: "The text field. Without a group, it draws the edge itself.",
    props: [
      { name: "aria-invalid", text: "Makes the edge red for an error." },
      {
        name: "aria-describedby",
        text: "The ids of the error and the description.",
      },
    ],
  },
  {
    name: "InputError",
    side: "start",
    text: "What is wrong, with an icon. It’s only there while there is an error.",
    props: [{ name: "icon", text: "Another icon, or false for none." }],
  },
  {
    name: "InputDescription",
    side: "end",
    text: "A hint, which always shows.",
  },
];

export default function TextFieldAnatomyFigure() {
  const id = useId();
  const errorId = `${id}-error`;
  const descriptionId = `${id}-description`;
  return (
    <Anatomy
      label="The parts of a text field"
      parts={parts}
      defaultPart="Input"
      width={272}
    >
      <InputField data-part="InputField">
        <InputLabel data-part="InputLabel" htmlFor={id}>
          Email
        </InputLabel>
        <InputGroup data-part="InputGroup">
          <InputSlot data-part="InputSlot">
            <IconMail aria-hidden />
          </InputSlot>
          <Input
            data-part="Input"
            id={id}
            defaultValue="maya@example"
            aria-invalid
            aria-describedby={`${errorId} ${descriptionId}`}
          />
        </InputGroup>
        <InputError data-part="InputError" id={errorId}>
          Add the end of the address
        </InputError>
        <InputDescription data-part="InputDescription" id={descriptionId}>
          Only your team can see it
        </InputDescription>
      </InputField>
    </Anatomy>
  );
}
