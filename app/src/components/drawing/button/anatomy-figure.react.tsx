/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconFileDownload } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Button",
    side: "start",
    text: "The button. With only text in it, it needs no other part.",
    props: [
      {
        name: "$layer",
        text: "The color, such as brand for the main action, or danger.",
      },
      { name: "$border", text: "Draws a line around it." },
      {
        name: "$size",
        text: "The size of the text. The padding, the gaps, and the icon follow it.",
      },
      {
        name: "$rounded",
        text: "How round the corners are. With full, the text moves in from the ends.",
      },
      {
        name: "render",
        text: "Another element for it, such as a link to a page.",
      },
    ],
  },
  {
    name: "ButtonSlot",
    side: "top",
    text: "The place of an icon, a count, or a short text, before or after the label. Hide an icon from screen readers with aria-hidden.",
    props: [
      {
        name: "$kind",
        text: "What is in it: an icon, a box such as a badge, or text.",
      },
      { name: "$floating", text: "Hangs it on a corner, such as a count." },
      { name: "$rowSpan", text: "How many lines of text it is as tall as." },
      { name: "$stack", text: "Keeps icons that take turns in one place." },
    ],
  },
  {
    name: "ButtonContent",
    side: "end",
    at: 0.15,
    text: "Puts the description below the label. With one line of text, leave it out.",
  },
  {
    name: "ButtonLabel",
    side: "top",
    text: "The main text, which is next to the slot. A long one is cut off at the end of the line.",
    props: [
      {
        name: "$stack",
        text: "Keeps the width for texts that take turns, such as Save and Saved.",
      },
      {
        name: "$truncate",
        text: "Whether a long text is cut off. False lets it wrap.",
      },
    ],
  },
  {
    name: "ButtonDescription",
    side: "end",
    text: "A quieter text below the label. Screen readers say it as a part of the name.",
  },
];

export default function ButtonAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a button"
      parts={parts}
      defaultPart="Button"
      width={232}
    >
      <Button data-part="Button" $border $size="lg" className="mx-auto w-fit">
        <ButtonSlot data-part="ButtonSlot" aria-hidden>
          <IconFileDownload />
        </ButtonSlot>
        <ButtonContent data-part="ButtonContent">
          <ButtonLabel data-part="ButtonLabel">Export</ButtonLabel>
          <ButtonDescription data-part="ButtonDescription">
            PDF with comments
          </ButtonDescription>
        </ButtonContent>
      </Button>
    </Anatomy>
  );
}
