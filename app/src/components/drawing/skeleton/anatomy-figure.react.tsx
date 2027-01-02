/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import type * as ui from "@ariakit/ui/components/skeleton.ariakit.react";
import {
  Skeleton,
  SkeletonBox,
  SkeletonCircle,
  SkeletonFill,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Skeleton",
    side: "end",
    at: 0.9,
    text: "The area that loads. It moves all placeholders in step, and fades the content in after them.",
    props: [
      {
        name: "loading",
        text: "Whether the placeholders show, or the children of the parts.",
      },
      {
        name: "delay",
        text: "How long it waits before the placeholders show.",
      },
      { name: "$animate", text: "The motion: shimmer or pulse." },
    ],
  },
  {
    name: "SkeletonCircle",
    side: "start",
    text: "Takes the place of a round picture. Give it the same size.",
  },
  {
    name: "SkeletonLine",
    side: "top",
    text: "Takes the place of one line of text. It has the font size and the line height of the text around it, so nothing moves later.",
  },
  {
    name: "SkeletonFill",
    side: "end",
    text: "Paints its one child as the placeholder, which keeps its own size. For buttons, badges, and inputs.",
  },
  {
    name: "SkeletonBox",
    side: "start",
    text: "Takes the place of anything else, such as a picture or a chart. Give it the same size.",
  },
];

export default function SkeletonAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a skeleton"
      parts={parts}
      defaultPart="SkeletonLine"
      width={280}
    >
      <Skeleton data-part="Skeleton" className="grid gap-4">
        <div className="flex items-center gap-3">
          <SkeletonCircle
            data-part="SkeletonCircle"
            className="size-10 shrink-0"
          />
          <div className="grid min-w-0 flex-1">
            <SkeletonLine data-part="SkeletonLine" className="w-full" />
            <SkeletonLine className="w-2/3" />
          </div>
          <SkeletonFill data-part="SkeletonFill">
            <Button $layer="brand">Follow</Button>
          </SkeletonFill>
        </div>
        <SkeletonBox data-part="SkeletonBox" className="h-24" />
      </Skeleton>
    </Anatomy>
  );
}
