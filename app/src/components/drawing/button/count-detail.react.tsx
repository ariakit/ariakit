/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconBell } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import {
  getBox,
  getRem,
  getScale,
  round,
  useMeasure,
  useWidth,
} from "../measure.ts";
import { Stage } from "../stage.react.tsx";

/** Half the height of the button in rem, which makes it a circle. */
const CIRCLE = 1.25;

export default function ButtonCountDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [radius, setRadius] = useState(CIRCLE);
  const width = useWidth(stageRef, 702);
  const rem = useMeasure(stageRef, getRem) ?? 16;
  const scale = getScale(width, 5.5 * rem, 4);

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    const count = button?.querySelector(".ui-slot-frame-floating");
    if (!button || !count) return null;
    return { button: getBox(button, stage), count: getBox(count, stage) };
  });
  const props = drawing && { ...drawing, scale };

  return (
    <Drawing label="A count on the corner of a button, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={props && <Overlay {...props} />}>
          <div
            className="grid place-items-center overflow-clip"
            style={{ height: `${2 * CIRCLE * scale + 7.5}rem` }}
          >
            <div style={{ transform: `scale(${scale})` }}>
              <Button
                aria-label="Notifications, 3 unread"
                $lightnessPush
                // Forced colors would add an edge, which takes room.
                $border={false}
                $rounded={`${radius}rem`}
              >
                <ButtonSlot>
                  <IconBell aria-hidden />
                </ButtonSlot>
                <ButtonSlot $kind="box" $floating aria-hidden>
                  <Badge $kind="solid" $layer="danger" $round>
                    3
                  </Badge>
                </ButtonSlot>
              </Button>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <Range
          label="Radius"
          min={0}
          max={CIRCLE}
          step={CIRCLE / 10}
          value={radius}
          format={(value) => `${round(value * rem)}px`}
          onChange={setRadius}
        />
        <DrawingStatus texts={[longestResult]}>
          {props && <Result inset={getInset(props)} radius={radius} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface CountProps {
  button: Box;
  count: Box;
  scale: number;
}

/**
 * Returns how far the center of the count is from the corner of the box, in
 * pixels before the zoom.
 */
function getInset({ button, count, scale }: CountProps) {
  const center = (count.left + count.right) / 2;
  return Math.max(0, round((button.right - center) / scale));
}

function Result({ inset, radius }: { inset: number; radius: number }) {
  if (inset) {
    return (
      <>
        The count would leave the curve behind on the corner of the box, so it
        moves in by <Ink tone="space">{inset}px</Ink> from both edges.
      </>
    );
  }
  if (!radius) return "The count is centered on the corner.";
  return "The count covers the whole curve, so it stays centered on the corner of the box.";
}

const longestResult = <Result inset={2.5} radius={CIRCLE} />;

function Overlay(props: CountProps) {
  const { button, count } = props;
  const inset = getInset(props);
  const x = (count.left + count.right) / 2;
  const y = (count.top + count.bottom) / 2;
  const at = button.bottom + 18;
  return (
    <>
      <Lines>
        <Outline box={button} tone="quiet" dashed />
        <Guide x={x} dashed from={count.top - 12} to={at + 6} />
        <Guide y={y} dashed from={button.left - 12} to={count.right + 12} />
        {inset > 0 && (
          <>
            <Guide
              x={button.right}
              tone="quiet"
              from={button.bottom}
              to={at + 6}
            />
            <Span from={x} to={button.right} at={at} />
          </>
        )}
      </Lines>
      {inset > 0 && (
        <Tag x={(x + button.right) / 2} y={at + 16}>
          {inset}
        </Tag>
      )}
      <Tag x={button.left - 16} y={y} tone="guide" anchor="end">
        center
      </Tag>
    </>
  );
}
