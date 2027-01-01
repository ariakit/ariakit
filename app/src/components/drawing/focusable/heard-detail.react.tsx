/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Focusable } from "@ariakit/react";
import { frame } from "@ariakit/ui/styles/frame";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardBar, HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

// Short, because the whole text is in the line when the area has no name.
const ferries = ["8:15 Lisbon", "9:40 Porto", "11:05 Faro", "1:30 Braga"];

const withLabel =
  "When the focus is in the area, a screen reader says what it is.";
const withoutLabel =
  "A region without a name doesn’t count as a region, so a screen reader gets only the text in it.";

export default function FocusableHeardDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const heard = useMeasure(stageRef, (stage) => {
    const area = stage.querySelector("[data-part=area]");
    return area && readHeard(area);
  });
  return (
    <Drawing label="What a screen reader gets from a scrollable area">
      <DrawingBox>
        <Stage ref={stageRef}>
          <div className="flex justify-center p-8">
            <Focusable
              data-part="area"
              role="region"
              aria-label={hasLabel ? "Ferry times" : undefined}
              {...frame.jsx({
                $layer: true,
                $lighten: true,
                $border: true,
                $rounded: "xl",
                $p: 4,
                className:
                  "grid h-28 w-full max-w-56 gap-2 overflow-auto ak-outline ak-outline-brand focus-visible:outline-2 data-focus-visible:outline-2",
              })}
            >
              {ferries.map((ferry) => (
                <p key={ferry}>{ferry}</p>
              ))}
            </Focusable>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine
            heard={heard}
            longest={{ name: ferries.join(" "), role: "text", states: [] }}
          />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <Switch label="aria-label" checked={hasLabel} onChange={setHasLabel} />
        <DrawingStatus texts={[withLabel, withoutLabel]}>
          {hasLabel ? withLabel : withoutLabel}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
