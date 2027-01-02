/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useTooltipStore } from "@ariakit/react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import type * as ui from "@ariakit/ui/components/tooltip.ariakit.react";
import {
  TooltipArrow,
  TooltipPopover,
  TooltipProvider,
  TooltipSlot,
  TooltipText,
} from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconSearch } from "@tabler/icons-react";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Tooltip",
    side: "end",
    at: 0.9,
    provider: true,
    text: "Goes around the element with the tooltip, such as a button, and adds the other parts for you.",
    props: [
      { name: "text", text: "What the tooltip says." },
      { name: "placement", text: "The side of the button that it’s on." },
      { name: "endSlot", text: "Adds a TooltipSlot after the text." },
      { name: "arrow", text: "Adds the TooltipArrow." },
    ],
  },
  {
    name: "TooltipPopover",
    side: "end",
    text: "The box of the tooltip. All other props of Tooltip go to it.",
    props: [
      { name: "$layer", text: "The color, such as danger." },
      { name: "$invert", text: "False takes the colors of the page." },
    ],
  },
  {
    name: "TooltipText",
    side: "start",
    text: "The text. Screen readers don’t read it, so the button has its own name.",
  },
  {
    name: "TooltipSlot",
    side: "top",
    text: "An icon or a shortcut beside the text.",
    props: [{ name: "$kind", text: "What is in it, such as text for a key." }],
  },
  {
    name: "TooltipArrow",
    side: "start",
    text: "Points to the button. It’s only there with the arrow prop.",
  },
  {
    name: "TooltipAnchor",
    side: "start",
    text: "The element with the tooltip. Tooltip adds this part to its child, so you need it only with a TooltipProvider of your own.",
  },
];

export default function TooltipRecipeAnatomyFigure() {
  const tooltip = useTooltipStore();
  const popup = useAnatomyPopup(tooltip);
  return (
    <Anatomy
      label="The parts of a tooltip with a shortcut"
      parts={parts}
      defaultPart="Tooltip"
      width={200}
      height="6.5rem"
    >
      <TooltipProvider store={tooltip}>
        <div className="flex h-full items-end justify-center">
          {/* Without a TooltipAnchor, the site doesn't take this one for the
              open tooltip, and its own tooltips keep their delay. */}
          <Button
            ref={tooltip.setAnchorElement}
            data-part="TooltipAnchor"
            aria-label="Search"
            $layer
          >
            <ButtonSlot>
              <IconSearch aria-hidden />
            </ButtonSlot>
          </Button>
        </div>
        <TooltipPopover
          data-part="TooltipPopover"
          hideOnHoverOutside={false}
          {...popup}
          className="transition-none"
        >
          <TooltipArrow data-part="TooltipArrow" />
          <TooltipText data-part="TooltipText">Search</TooltipText>
          <TooltipSlot data-part="TooltipSlot" $kind="text">
            <Kbd>S</Kbd>
          </TooltipSlot>
        </TooltipPopover>
      </TooltipProvider>
    </Anatomy>
  );
}
