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
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { IconBookmark } from "@tabler/icons-react";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart, PartBoxes } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

/** The space below the arrow, whose tip is in the middle of its box. */
function getGutter(boxes: PartBoxes) {
  const { Tooltip: box, TooltipArrow: arrow } = boxes;
  if (!box) return null;
  if (!arrow) return null;
  const bottom = arrow.top + arrow.height / 2;
  return getSpaceBelow({ ...box, bottom }, boxes.TooltipAnchor);
}

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "TooltipProvider",
    side: "end",
    at: 0.15,
    provider: true,
    text: "Holds the state, and shares it with the other parts.",
    props: [
      {
        name: "placement",
        text: "The side of the anchor where it opens. Above it by default.",
      },
      {
        name: "timeout",
        text: "The delay before it shows for the pointer. 500 milliseconds by default.",
      },
    ],
  },
  {
    name: "Tooltip",
    side: "start",
    text: "The hint. It hides when the pointer leaves the anchor, or with the Escape key.",
    props: [
      {
        name: "gutter",
        text: "The space between the anchor and the tooltip, or its arrow.",
        mark: getGutter,
      },
      {
        name: "portal",
        text: "Puts it at the end of the page, so nothing cuts it off. On by default.",
      },
    ],
  },
  {
    name: "TooltipArrow",
    side: "start",
    text: "Points to the anchor.",
    props: [{ name: "size", text: "The size in pixels. 16 by default." }],
  },
  {
    name: "TooltipAnchor",
    side: "start",
    text: "The element with the hint. Put your button in its render prop. Keyboard focus shows the tooltip at once.",
    props: [
      { name: "showOnHover", text: "Whether the pointer shows the tooltip." },
    ],
  },
];

export default function TooltipAnatomyFigure() {
  const store = ak.useTooltipStore();
  const popup = useAnatomyPopup(store);
  return (
    <Anatomy
      label="The parts of a tooltip"
      parts={parts}
      defaultPart="Tooltip"
      width={160}
      height="6.5rem"
    >
      <ak.TooltipProvider store={store}>
        <div className="flex h-full items-end justify-center">
          {/* Without a TooltipAnchor, the site doesn't take this one for the
              open tooltip, and its own tooltips keep their delay. */}
          <ak.Button
            ref={store.setAnchorElement}
            data-part="TooltipAnchor"
            aria-label="Bookmark"
            {...button.jsx({ $lightnessPush: true })}
          >
            <ButtonSlot>
              <IconBookmark aria-hidden />
            </ButtonSlot>
          </ak.Button>
        </div>
        <ak.Tooltip
          data-part="Tooltip"
          hideOnHoverOutside={false}
          {...popup}
          {...tooltip.jsx({ className: "transition-none" })}
        >
          <ak.TooltipArrow data-part="TooltipArrow" />
          Bookmark
        </ak.Tooltip>
      </ak.TooltipProvider>
    </Anatomy>
  );
}
