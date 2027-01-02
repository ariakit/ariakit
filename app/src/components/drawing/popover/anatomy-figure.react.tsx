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
  PopoverDescription,
  PopoverDisclosure,
  PopoverHeading,
} from "@ariakit/ui/components/popover.ariakit.react";
import { popover, popoverDismiss } from "@ariakit/ui/styles/popover";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart, PartBoxes } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

/** The space above the arrow, whose tip is in the middle of its box. */
function getGutter(boxes: PartBoxes) {
  const { Popover: box, PopoverArrow: arrow } = boxes;
  if (!box) return null;
  if (!arrow) return null;
  const top = arrow.top + arrow.height / 2;
  return getSpaceBelow(boxes.PopoverDisclosure, { ...box, top });
}

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "PopoverProvider",
    side: "start",
    at: 0.07,
    provider: true,
    text: "Holds the state, and shares it with the other parts.",
    props: [
      { name: "open", text: "Whether the popover shows." },
      {
        name: "placement",
        text: "The side of the button where it opens. Below it by default.",
      },
    ],
  },
  {
    name: "PopoverDisclosure",
    side: "start",
    text: "The button that opens and closes the popover.",
  },
  {
    name: "Popover",
    side: "end",
    at: 0.95,
    text: "The popup. It takes the focus when it opens, and turns to the other side when there’s no room.",
    props: [
      {
        name: "gutter",
        text: "The space between the button and the popover, or its arrow.",
        mark: getGutter,
      },
      {
        name: "modal",
        text: "Blocks the page around it, like a dialog.",
      },
      {
        name: "portal",
        text: "Puts it at the end of the page, so nothing cuts it off.",
      },
    ],
  },
  {
    name: "PopoverArrow",
    side: "start",
    text: "Points to the button, also when the popover moves to another side.",
    props: [{ name: "size", text: "The size in pixels. 30 by default." }],
  },
  {
    name: "PopoverHeading",
    side: "start",
    text: "The title. It names the popover for screen readers.",
  },
  {
    name: "PopoverDescription",
    side: "start",
    text: "Screen readers say it after the title when the popover opens.",
  },
  {
    name: "PopoverDismiss",
    side: "end",
    text: "A button that closes the popover.",
  },
];

export default function PopoverAnatomyFigure() {
  const store = ak.usePopoverStore();
  const popup = useAnatomyPopup(store);
  return (
    <Anatomy
      label="The parts of a popover"
      parts={parts}
      defaultPart="Popover"
      width={276}
      height="15rem"
    >
      <ak.PopoverProvider store={store}>
        <div className="flex justify-center">
          <PopoverDisclosure data-part="PopoverDisclosure" $lightnessPush>
            View invite
          </PopoverDisclosure>
        </div>
        <ak.Popover
          data-part="Popover"
          gutter={4}
          {...popup}
          {...popover.jsx({
            className: "flex w-[100cqi] flex-col gap-4 transition-none",
          })}
        >
          <ak.PopoverArrow data-part="PopoverArrow" />
          <PopoverHeading data-part="PopoverHeading">
            Team meeting
          </PopoverHeading>
          <PopoverDescription data-part="PopoverDescription">
            We are going to discuss what we have achieved on the project.
          </PopoverDescription>
          <ak.PopoverDismiss
            data-part="PopoverDismiss"
            {...popoverDismiss.jsx({ $layer: "brand", className: "self-end" })}
          >
            Accept
          </ak.PopoverDismiss>
        </ak.Popover>
      </ak.PopoverProvider>
    </Anatomy>
  );
}
