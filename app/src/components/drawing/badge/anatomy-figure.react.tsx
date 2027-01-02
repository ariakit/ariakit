/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/badge.ariakit.react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { IconCircleCheck } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Badge",
    side: "end",
    text: "The box with the color. Its size follows the text around it.",
    props: [
      { name: "$layer", text: "The color, such as success or warning." },
      { name: "$kind", text: "How it’s painted: tint or solid." },
      { name: "$border", text: "Adds a ring, also for an outline." },
      { name: "$round", text: "Keeps a count of one digit a circle." },
    ],
  },
  {
    name: "BadgeSlot",
    side: "start",
    at: 0.2,
    text: "An icon or a picture beside the label. Without a meaning of its own, hide it with aria-hidden.",
    props: [{ name: "$kind", text: "What is in it, such as an avatar." }],
  },
  {
    name: "BadgeLabel",
    side: "top",
    text: "The text. The badge adds it for you when it has only text.",
  },
];

export default function BadgeAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a badge"
      parts={parts}
      defaultPart="Badge"
      width={200}
    >
      <div className="flex justify-center text-2xl">
        <Badge data-part="Badge" $layer="success">
          <BadgeSlot data-part="BadgeSlot">
            <IconCircleCheck aria-hidden />
          </BadgeSlot>
          <BadgeLabel data-part="BadgeLabel">Published</BadgeLabel>
        </Badge>
      </div>
    </Anatomy>
  );
}
