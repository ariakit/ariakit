/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Slider } from "@ariakit/ui/components/slider.ariakit.react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, px, round, useMeasure, useWidth } from "../measure.ts";
import type { Box } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const THUMB = 20;
const MAX_THICKNESS = 32;
const MARGIN = 32;
/** The space above the slider and below its marks for the values. */
const TOP = 56;
const BOTTOM = 48;

export default function ThumbDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [thickness, setThickness] = useState(8);
  const [value, setValue] = useState(20);
  const width = useWidth(stageRef, 702);
  const scale = width < 560 ? 2 : 3;

  const result = useMeasure(stageRef, (stage) => {
    const track = stage.querySelector(".ui-slider-track");
    const thumb = stage.querySelector<HTMLElement>(".ui-slider-thumb");
    const marks = stage.querySelectorAll(".ui-slider-mark");
    const first = marks[0];
    const last = marks[marks.length - 1];
    const label = first?.firstElementChild;
    if (!track || !thumb || !first || !last || !label) return null;
    // Forced colors hide the drawn parts, and show the native control.
    if (!track.getClientRects().length) return "native";
    const getCenter = (element: Element) => {
      const { left, right } = getBox(element, stage);
      return (left + right) / 2;
    };
    return {
      track: getBox(track, stage),
      thumb: getCenter(thumb),
      // The thumb gets larger or smaller while people use it, which a size
      // without transforms leaves out.
      size: thumb.offsetWidth,
      // The marks at the limits are at the first and the last place of the
      // thumb.
      from: getCenter(first),
      to: getCenter(last),
      marksBottom: getBox(first, stage).bottom,
      labelsBottom: getBox(label, stage).bottom,
    };
  });

  const native = result === "native";
  const drawing = native ? null : result;
  const overlay = drawing && (
    <Marks {...drawing} size={drawing.size * scale}>
      <Tag x={drawing.thumb} y={20} tone="guide">
        {value}
      </Tag>
      <Tag x={drawing.from + 8} y={drawing.labelsBottom + 24} anchor="start">
        {round((drawing.from - drawing.track.left) / scale)}
      </Tag>
      <Tag x={drawing.to - 8} y={drawing.labelsBottom + 24} anchor="end">
        {round((drawing.track.right - drawing.to) / scale)}
      </Tag>
    </Marks>
  );
  return (
    <Drawing label="The way of a thumb along its track, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              // The line in the middle of the track stays in its place.
              paddingTop:
                TOP +
                ((MAX_THICKNESS - Math.max(THUMB, thickness)) / 2) * scale,
              paddingInline: MARGIN,
              // The marks grow with the font size of the page.
              height: `calc(${TOP + MAX_THICKNESS * scale + BOTTOM}px + ${2 * scale}rem)`,
            }}
          >
            <div
              className="origin-top-left"
              style={{
                width: (width - 2 * MARGIN) / scale,
                transform: `scale(${scale})`,
              }}
            >
              <Slider
                aria-label="Place of the thumb"
                value={value}
                onChange={(event) =>
                  setValue(event.currentTarget.valueAsNumber)
                }
                $thumbSize={px(THUMB)}
                track={{ $thickness: px(thickness) }}
                marks={{ step: 10, majorStep: 50 }}
              />
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Thickness of the track"
          min={2}
          max={MAX_THICKNESS}
          stops={[THUMB]}
          value={thickness}
          format={px}
          onChange={setThickness}
        />
        <DrawingStatus>
          {native &&
            "Your system colors show the native slider here, so the drawing has no values."}
          {drawing && (
            <Result
              stop={round((drawing.from - drawing.track.left) / scale)}
              space={round((drawing.track.height / scale - drawing.size) / 2)}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface MarksProps {
  track: Box;
  thumb: number;
  size: number;
  from: number;
  to: number;
  marksBottom: number;
  labelsBottom: number;
  children: ReactNode;
}

/** The way of the thumb, and the parts of the track that it leaves free. */
function Marks({
  track,
  thumb,
  size,
  from,
  to,
  marksBottom,
  labelsBottom,
  children,
}: MarksProps) {
  const middle = (track.top + track.bottom) / 2;
  const end = labelsBottom + 24;
  return (
    <>
      <Lines>
        {[from, to].map((x, index) => (
          <g key={index}>
            <Outline
              box={{
                left: x - size / 2,
                top: middle - size / 2,
                width: size,
                height: size,
              }}
              tone="quiet"
              dashed
              radius={size / 2}
            />
            <Guide
              x={x}
              tone="quiet"
              dashed
              from={middle - size / 2}
              to={marksBottom}
            />
            <Guide x={x} tone="space" from={labelsBottom + 4} to={end + 6} />
          </g>
        ))}
        <Guide x={thumb} from={28} to={marksBottom} />
        <Span from={track.left} to={from} at={end} />
        <Span from={to} to={track.right} at={end} />
      </Lines>
      {children}
    </>
  );
}

interface ResultProps {
  /** The distance from the end of the track to the last place of the center. */
  stop: number;
  /** The distance from the thumb to the edge of a thicker track. */
  space: number;
}

function Result({ stop, space }: ResultProps) {
  const distance = <Ink tone="space">{stop}px</Ink>;
  if (space <= 0) {
    return (
      <>
        The center of the thumb stops {distance} before each end, where the
        thumb and the track end together.
      </>
    );
  }
  return (
    <>
      The track is thicker than the thumb, so the center stops {distance} before
      each end. That leaves {space}px around the thumb on all sides.
    </>
  );
}
