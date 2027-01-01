/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Skeleton,
  SkeletonCircle,
  SkeletonLine,
  useSkeletonState,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { useMeasure } from "../measure.ts";

// The lines for the status, the group, its two texts, and its button. Each one
// keeps its place, also while it's empty.
const rooms = [
  { role: "status", states: ["Loading profile"] },
  { name: "Profile", role: "group", states: ["busy"] },
  { name: "Maya Li", role: "text", states: [] },
  { name: "Designer", role: "text", states: [] },
  { name: "Message", role: "button", states: ["unavailable"] },
];

/** A button outside the parts, which has to wait for the data itself. */
function MessageButton() {
  const state = useSkeletonState();
  return (
    <Button $border disabled={state !== "content"} className="w-full">
      <ButtonLabel>Message</ButtonLabel>
    </Button>
  );
}

export default function SkeletonHeardDetail() {
  const ref = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const lines = useMeasure(ref, (stage) =>
    Array.from(stage.querySelectorAll("p, [role=group], button"), (part) => {
      const heard = readHeard(part);
      // A text with only placeholders gives nothing to a screen reader.
      return heard.role === "text" && !heard.name ? null : heard;
    }),
  );
  return (
    <Drawing label="What a screen reader reads while a profile loads">
      <DrawingBox className="text-sm sm:grid-cols-2">
        <div
          ref={ref}
          className="grid grid-cols-[minmax(0,1fr)] place-items-center p-6"
        >
          {/* Screen readers can skip a message in a busy region. */}
          <p role="status" className="sr-only">
            {loading ? "Loading profile" : "Profile loaded"}
          </p>
          <div
            role="group"
            aria-label="Profile"
            aria-busy={loading}
            className="w-44 max-w-full"
          >
            <Skeleton loading={loading} className="grid gap-4">
              <div className="flex items-center gap-3">
                <SkeletonCircle className="size-10">
                  <Avatar $size={10} $layer="brand" $hue="blue">
                    ML
                  </Avatar>
                </SkeletonCircle>
                <div>
                  <p className="font-medium">
                    <SkeletonLine className="w-16">Maya Li</SkeletonLine>
                  </p>
                  <p className="ak-ink-80">
                    <SkeletonLine className="w-20">Designer</SkeletonLine>
                  </p>
                </div>
              </div>
              <MessageButton />
            </Skeleton>
          </div>
        </div>
        <div className="grid content-start gap-1.5 border-(--ak-edge) p-4 max-sm:border-t sm:border-s">
          <span className="ak-ink-70 text-xs">Screen reader</span>
          <div>
            {rooms.map((room, index) => (
              <HeardLine key={index} heard={lines?.[index]} longest={room} />
            ))}
          </div>
        </div>
      </DrawingBox>
      <DrawingControls>
        <Switch label="Loading" checked={loading} onChange={setLoading} />
      </DrawingControls>
    </Drawing>
  );
}
