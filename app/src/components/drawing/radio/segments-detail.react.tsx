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
import {
  RadioCard,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useRef, useState } from "react";
import { Range, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Corner, Guide, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import {
  getBox,
  getRadius,
  px,
  round,
  useMeasure,
  useWidth,
} from "../measure.ts";
import { Stage } from "../stage.react.tsx";

export default function SegmentsDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [surface, setSurface] = useState(true);
  const [corner, setCorner] = useState(8);
  const width = useWidth(stageRef, 702);
  // The selected segment stays in view on a phone, also with a larger font.
  const scale = width < 560 ? 2 : 3;

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    const segment = stage.querySelector(".ui-choice-card");
    const group = stage.querySelector(".ui-carousel");
    if (!button || !segment || !group) return null;
    return {
      button: getBox(button, stage),
      segment: getBox(segment, stage),
      group: getBox(group, stage),
      segmentCorner: getRadius(segment),
      groupCorner: getRadius(group),
    };
  });

  const padding =
    drawing && round((drawing.segment.top - drawing.group.top) / scale);
  const overlay = drawing && (
    <>
      <Lines>
        <Guide y={drawing.button.top} tone="quiet" dashed />
        <Guide y={drawing.button.bottom} tone="quiet" dashed />
        <Span
          from={drawing.button.top}
          to={drawing.button.bottom}
          at={drawing.button.left - 20}
          vertical
          tone="quiet"
        />
        <Span
          from={drawing.segment.top}
          to={drawing.segment.bottom}
          at={(drawing.button.right + drawing.group.left) / 2}
          vertical
          tone="guide"
        />
        {!!padding && (
          <Corner
            box={drawing.group}
            radius={drawing.groupCorner * scale}
            side="top"
            tone="space"
          />
        )}
        <Corner
          box={drawing.segment}
          radius={drawing.segmentCorner * scale}
          side="left"
        />
      </Lines>
      <Tag
        x={drawing.button.left - 20}
        y={(drawing.button.top + drawing.button.bottom) / 2}
        tone="quiet"
      >
        {round(drawing.button.height / scale)}
      </Tag>
      <Tag
        x={(drawing.button.right + drawing.group.left) / 2}
        y={(drawing.segment.top + drawing.segment.bottom) / 2}
        tone="guide"
      >
        {round(drawing.segment.height / scale)}
      </Tag>
      {!!padding && (
        <Tag x={drawing.group.left} y={drawing.group.top - 14} anchor="start">
          corner {round(drawing.groupCorner)}
        </Tag>
      )}
      <Tag
        x={drawing.group.left}
        y={drawing.group.bottom + 14}
        tone="guide"
        anchor="start"
      >
        corner {round(drawing.segmentCorner)}
      </Tag>
    </>
  );
  return (
    <Drawing label="A segmented control beside a button, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            // The control grows with the font size of the page.
            style={{ height: `${2.5 * scale + 6}rem` }}
            className="px-10 py-12"
          >
            <div
              className="flex w-max origin-top-left items-center gap-3"
              style={{ transform: `scale(${scale})` }}
            >
              <Button $layer="brand" $rounded={px(corner)}>
                New
              </Button>
              <RadioGroup
                aria-label="View"
                defaultValue="List"
                $kind="segmented"
                $rounded={px(corner)}
                $layer={surface || "transparent"}
              >
                <RadioCard value="List" $kind="segmented">
                  <RadioCardLabel>List</RadioCardLabel>
                </RadioCard>
                <RadioCard value="Board" $kind="segmented">
                  <RadioCardLabel>Board</RadioCardLabel>
                </RadioCard>
              </RadioGroup>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Corner"
          min={2}
          max={16}
          value={corner}
          format={px}
          onChange={setCorner}
        />
        <Switch label="Surface" checked={surface} onChange={setSurface} />
        <DrawingStatus className="sm:col-span-full">
          {drawing && (
            <Result
              padding={padding ?? 0}
              segment={round(drawing.segment.height / scale)}
              control={round(drawing.group.height / scale)}
              button={round(drawing.button.height / scale)}
              corner={round(drawing.groupCorner - drawing.segmentCorner)}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  padding: number;
  segment: number;
  control: number;
  button: number;
  /** How much larger the corner of the surface is than the one of a segment. */
  corner: number;
}

function Result({ padding, segment, control, button, corner }: ResultProps) {
  const height = <Ink tone="guide">{segment}px</Ink>;
  if (!padding) {
    return (
      <>
        Without a surface, the control has no padding. Its segments are {height}{" "}
        tall, and the button is {button}px.
      </>
    );
  }
  return (
    <>
      The segments are {height} tall. With {padding}px around them, the control
      is {control}px, and the button is {button}px. The corner of the control is{" "}
      {corner}px larger.
    </>
  );
}
