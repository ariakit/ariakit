/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
import { useRef, useState } from "react";
import { Range, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Outline, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, px, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const HEIGHT = 300;
const MARGIN = 32;

export default function CalloutIconDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(16);
  const [title, setTitle] = useState(true);
  const width = useWidth(stageRef, 702);
  const scale = width < 480 ? 1.5 : 4;

  const drawing = useMeasure(stageRef, (stage) => {
    const callout = stage.querySelector("[role=note]");
    const icon = callout?.querySelector("svg");
    if (!callout || !icon) return null;
    return {
      callout: getBox(callout, stage),
      // In dark mode and with forced colors, the edge of the callout is a
      // border, which is not a part of the space around the icon.
      edge: Number.parseFloat(getComputedStyle(callout).borderTopWidth) || 0,
      icon: getBox(icon, stage),
    };
  });

  return (
    <Drawing label="The icon at the start of a callout, enlarged">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing} scale={scale} />}
        >
          <div
            className="overflow-clip"
            style={{ height: HEIGHT, padding: MARGIN }}
          >
            <div
              className="origin-top-left"
              style={{
                width: `${100 / scale}%`,
                transform: `scale(${scale})`,
                fontSize: size,
              }}
            >
              <Callout type="tip">
                <CalloutTitle $show={title} />
                <p>Save the map before you lose the signal.</p>
              </Callout>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Text size"
          min={14}
          max={24}
          value={size}
          format={px}
          onChange={setSize}
        />
        <Switch label="Title" checked={title} onChange={setTitle} />
        <DrawingStatus className="sm:col-span-full">
          {drawing && <Result {...drawing} title={title} scale={scale} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  callout: Box;
  edge: number;
  icon: Box;
  scale: number;
}

interface ResultProps extends PlaceProps {
  title: boolean;
}

/** Returns the space between the icon and the edges of the callout. */
function getSpaces({ callout, edge, icon, scale }: PlaceProps) {
  return {
    start: round((icon.left - callout.left) / scale - edge),
    top: round((icon.top - callout.top) / scale - edge),
  };
}

function Result({ title, ...props }: ResultProps) {
  const { start, top } = getSpaces(props);
  return (
    <>
      The icon is as large as the text,{" "}
      <Ink tone="guide">{round(props.icon.height / props.scale)}px</Ink>. It’s{" "}
      <Ink tone="space">{start}px</Ink> from the side and{" "}
      <Ink tone="space">{top}px</Ink> from the top, in the middle of the first
      line of the {title ? "title" : "body"}.
    </>
  );
}

function Overlay(props: PlaceProps) {
  const { callout, edge, icon, scale } = props;
  const { start, top } = getSpaces(props);
  const inner = {
    left: callout.left + edge * scale,
    top: callout.top + edge * scale,
  };
  const middle = (icon.top + icon.bottom) / 2;
  return (
    <>
      <Lines>
        <Hatch
          box={{
            left: inner.left,
            top: icon.top,
            width: icon.left - inner.left,
            height: icon.height,
          }}
        />
        <Hatch
          box={{
            left: icon.left,
            top: inner.top,
            width: icon.width,
            height: icon.top - inner.top,
          }}
        />
        <Outline box={icon} dashed />
        <Guide y={middle} from={icon.right} to={callout.right} dashed />
      </Lines>
      <Tag x={(inner.left + icon.left) / 2} y={middle}>
        {start}
      </Tag>
      <Tag x={(icon.left + icon.right) / 2} y={(inner.top + icon.top) / 2}>
        {top}
      </Tag>
    </>
  );
}
