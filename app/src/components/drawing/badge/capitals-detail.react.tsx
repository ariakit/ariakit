/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { getPart } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

const HEIGHT = 240;
const DEFAULT_SIZE = 0.8125;
/** The size of the heading, which fits on a phone at any font size. */
const TEXT_SIZE = 24;

export default function BadgeCapitalsDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const width = useWidth(stageRef, 702);
  const scale = width < 480 ? 1.5 : 3.5;

  const drawing = useMeasure(stageRef, (stage) => {
    const heading = getPart(stage, "heading-capital");
    const label = getPart(stage, "badge-capital");
    const badge = stage.querySelector(".ui-badge");
    if (!heading || !label || !badge) return null;
    return {
      heading: getBox(heading, stage),
      label: getBox(label, stage),
      end: getBox(badge, stage).right,
    };
  });

  return (
    <Drawing label="A heading and its badge, enlarged">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && <Overlay {...drawing} width={width} scale={scale} />
          }
        >
          <div
            className="flex items-center justify-center overflow-clip"
            style={{ height: HEIGHT }}
          >
            {/* The outline of the page has no place for a heading of a
                drawing. */}
            <p
              className="flex-none font-semibold whitespace-nowrap"
              style={{ fontSize: TEXT_SIZE, transform: `scale(${scale})` }}
            >
              <Capital part="heading-capital" />
              Maps{" "}
              <Badge $kind="solid" $size={size}>
                <BadgeLabel>
                  <Capital part="badge-capital" />
                  Beta
                </BadgeLabel>
              </Badge>
            </p>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-2">
        <Range
          label="Badge size"
          min={0.5}
          max={1}
          step={0.0625}
          value={size}
          format={(value) => `$size={${value}}`}
          onChange={setSize}
        />
        <DrawingStatus lines={3}>
          {drawing && <Result {...drawing} scale={scale} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

/** An empty box as tall as a capital letter of the text around it. */
function Capital({ part }: { part: string }) {
  return (
    <span aria-hidden data-part={part} className="inline-block h-[1cap] w-0" />
  );
}

interface CapitalsProps {
  /** The box of a capital letter of the heading. */
  heading: Box;
  /** The box of a capital letter of the badge. */
  label: Box;
  /** Where the badge ends. */
  end: number;
  scale: number;
}

/** Returns how much lower and higher the capitals of the badge are. */
function getSpaces({ heading, label, scale }: CapitalsProps) {
  return {
    above: round((label.top - heading.top) / scale),
    below: round((heading.bottom - label.bottom) / scale),
  };
}

function Result(props: CapitalsProps) {
  const { above, below } = getSpaces(props);
  if (!above && !below) {
    return "Both texts have the same size, so their capitals start and end on the same lines.";
  }
  return (
    <>
      The capitals of the badge start <Ink tone="space">{above}px</Ink> below
      the ones of the heading, and end <Ink tone="space">{below}px</Ink> above
      them.
    </>
  );
}

interface OverlayProps extends CapitalsProps {
  width: number;
}

function Overlay({ width, ...props }: OverlayProps) {
  const { heading, label, end } = props;
  const { above, below } = getSpaces(props);
  const start = end + 8;
  return (
    <>
      <Lines>
        <Guide y={heading.top} dashed />
        <Guide y={heading.bottom} dashed />
        <Guide y={(heading.top + heading.bottom) / 2} tone="quiet" />
        <Guide y={label.top} tone="space" from={label.left} />
        <Guide y={label.bottom} tone="space" from={label.left} />
        <Hatch
          box={{
            left: start,
            top: heading.top,
            width: width - start,
            height: label.top - heading.top,
          }}
        />
        <Hatch
          box={{
            left: start,
            top: label.bottom,
            width: width - start,
            height: heading.bottom - label.bottom,
          }}
        />
      </Lines>
      <Tag x={width - 4} y={heading.top - 12} anchor="end">
        {above}
      </Tag>
      <Tag x={width - 4} y={heading.bottom + 12} anchor="end">
        {below}
      </Tag>
    </>
  );
}
