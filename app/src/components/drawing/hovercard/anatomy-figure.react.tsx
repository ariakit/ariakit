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
  HovercardDescription,
  HovercardHeading,
} from "@ariakit/ui/components/hovercard.ariakit.react";
import { hovercard } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { IconChevronDown } from "@tabler/icons-react";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "HovercardProvider",
    side: "start",
    at: 0.07,
    provider: true,
    text: "Holds the state, and shares it with the other parts.",
    props: [
      {
        name: "timeout",
        text: "The delay before it opens and closes. 500 milliseconds by default.",
      },
      {
        name: "placement",
        text: "The side of the link where it opens. Below it by default.",
      },
    ],
  },
  {
    name: "HovercardAnchor",
    side: "start",
    text: "The link. The hovercard opens when the pointer rests on it.",
    props: [
      {
        name: "showOnHover",
        text: "Whether the pointer opens the hovercard.",
      },
    ],
  },
  {
    name: "HovercardDisclosure",
    side: "end",
    text: "A button for people who use a keyboard. It shows once the link gets keyboard focus.",
  },
  {
    name: "Hovercard",
    side: "end",
    at: 0.95,
    text: "The popup. It stays open while the pointer is on it or moves toward it.",
    props: [
      {
        name: "gutter",
        text: "The space between the link and the hovercard.",
        mark: (boxes) => getSpaceBelow(boxes.HovercardAnchor, boxes.Hovercard),
      },
      {
        name: "portal",
        text: "Puts it at the end of the page, so nothing cuts it off.",
      },
      {
        name: "hideOnHoverOutside",
        text: "Whether it closes when the pointer leaves it.",
      },
    ],
  },
  {
    name: "HovercardHeading",
    side: "start",
    text: "The title. It names the hovercard for screen readers.",
  },
  {
    name: "HovercardDescription",
    side: "start",
    text: "Describes the hovercard for screen readers.",
  },
];

export default function HovercardAnatomyFigure() {
  const store = ak.useHovercardStore();
  const popup = useAnatomyPopup(store);
  return (
    <Anatomy
      label="The parts of a hovercard"
      parts={parts}
      defaultPart="Hovercard"
      width={240}
      height="12.5rem"
    >
      <ak.HovercardProvider store={store}>
        <div className="flex items-center justify-center gap-2">
          <ak.HovercardAnchor
            data-part="HovercardAnchor"
            href="https://bsky.app/profile/ariakit.com"
            {...link.jsx()}
          >
            @ariakit.com
          </ak.HovercardAnchor>
          {/* The real one shows once the link gets keyboard focus. */}
          <button
            type="button"
            data-part="HovercardDisclosure"
            aria-label="More details about Ariakit"
            // The link is in the middle, as the hovercard is.
            className="-me-6"
          >
            <IconChevronDown aria-hidden className="size-4" />
          </button>
        </div>
        <ak.Hovercard
          data-part="Hovercard"
          gutter={8}
          hideOnHoverOutside={false}
          {...popup}
          {...hovercard.jsx({
            className: "flex w-[100cqi] flex-col gap-4 transition-none",
          })}
        >
          <HovercardHeading data-part="HovercardHeading">
            Ariakit
          </HovercardHeading>
          <HovercardDescription data-part="HovercardDescription">
            Toolkit with accessible components and styles for your web app.
          </HovercardDescription>
        </ak.Hovercard>
      </ak.HovercardProvider>
    </Anatomy>
  );
}
