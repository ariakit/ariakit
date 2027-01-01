/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/copy-button.ariakit.react";
import {
  CopyButton,
  CopyButtonIcon,
  CopyButtonLabel,
} from "@ariakit/ui/components/copy-button.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "CopyButton",
    side: "end",
    text: "Copies the text, and shows the result. Without children, it has only the icon, and the label in a tooltip.",
    props: [
      { name: "value", text: "The text to copy, or a function for it." },
      { name: "label", text: "The name of a button with only the icon." },
      { name: "copiedLabel", text: "The text after a copy." },
      { name: "failedLabel", text: "The text when the copy fails." },
      {
        name: "feedbackDuration",
        text: "How long the result stays, 2 seconds by default.",
      },
    ],
  },
  {
    name: "CopyButtonIcon",
    side: "start",
    text: "Turns into a check after a copy, and into an X when it fails. The button adds it for you.",
  },
  {
    name: "CopyButtonLabel",
    side: "top",
    text: "The text, which the result replaces. It has room for the longer one, so the button keeps its width.",
  },
];

export default function CopyButtonAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a copy button"
      parts={parts}
      defaultPart="CopyButton"
      width={200}
    >
      <div className="flex justify-center text-xl">
        <CopyButton
          data-part="CopyButton"
          value="https://example.com"
          parts={false}
          $layer
        >
          <CopyButtonIcon data-part="CopyButtonIcon" />
          <CopyButtonLabel data-part="CopyButtonLabel">
            Copy link
          </CopyButtonLabel>
        </CopyButton>
      </div>
    </Anatomy>
  );
}
