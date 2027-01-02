/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as groupUi from "@ariakit/ui/components/button-group.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import type * as buttonUi from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconArrowsShuffle, IconRepeat } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof buttonUi & typeof groupUi>[] = [
  {
    name: "ButtonGroup",
    side: "end",
    at: 0.5,
    text: "Groups buttons that belong together. One button doesn’t need it.",
    props: [
      { name: "aria-label", text: "The name for screen readers." },
      { name: "$kind", text: "segmented puts the buttons in one frame." },
    ],
  },
  {
    name: "Button",
    side: "start",
    text: "The button. Its name stays the same when it’s on, because screen readers also say that it’s pressed.",
    props: [
      { name: "aria-pressed", text: "Whether it’s on." },
      { name: "onClick", text: "Your code changes the state here." },
      {
        name: "$selectedInvert",
        text: "Inverts the colors while it’s on. Without a variant such as this one, it looks the same on and off.",
      },
      { name: "$size", text: "The size of the text and the space around it." },
    ],
  },
  {
    name: "ButtonSlot",
    side: "top",
    text: "An icon or a count beside the label. A button with only a slot needs an aria-label.",
    props: [{ name: "$kind", text: "What is in it, such as a badge." }],
  },
  {
    name: "ButtonLabel",
    side: "top",
    text: "The text beside a slot. With only text in the button, leave it out.",
  },
];

export default function ToggleButtonAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a toggle button"
      parts={parts}
      defaultPart="Button"
      width={264}
    >
      <ButtonGroup
        data-part="ButtonGroup"
        aria-label="Playback"
        className="mx-auto w-fit"
      >
        <Button data-part="Button" aria-pressed $layer $selectedInvert>
          <ButtonSlot data-part="ButtonSlot">
            <IconArrowsShuffle aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Shuffle</ButtonLabel>
        </Button>
        <Button aria-pressed={false} $layer $selectedInvert>
          <ButtonSlot>
            <IconRepeat aria-hidden />
          </ButtonSlot>
          <ButtonLabel data-part="ButtonLabel">Loop</ButtonLabel>
        </Button>
      </ButtonGroup>
    </Anatomy>
  );
}
