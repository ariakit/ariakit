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
  SkeletonFill,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import type { CSSProperties } from "react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

/** Cuts off a part of a copy, and leaves room for the rings at its edges. */
function getClip({ left = 0, right = 0 }) {
  const getInset = (value: number) => (value ? `${value}%` : "-4px");
  return `inset(-4px ${getInset(right)} -4px ${getInset(left)})`;
}

export default function PlaceholderDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(50);
  const width = useWidth(stageRef, 702);
  const narrow = width < 480;
  const scale = narrow ? 1 : 2.5;
  const edge = narrow ? 24 : 40;

  const drawing = useMeasure(stageRef, (stage) => {
    const [content, placeholder] = stage.querySelectorAll("[data-copy]");
    const name = content?.querySelector("[data-name]");
    const line = placeholder?.querySelector("[data-name]");
    const bar = line?.querySelector(".ui-skeleton-line");
    if (!content || !placeholder || !name || !line || !bar) return null;
    return {
      content: getBox(content, stage),
      placeholder: getBox(placeholder, stage),
      name: getBox(name, stage),
      line: getBox(line, stage),
      bar: Number.parseFloat(getComputedStyle(bar, "::before").height) || 0,
    };
  });
  const middle = drawing ? (drawing.line.top + drawing.line.bottom) / 2 : 0;
  const bar = drawing ? (drawing.bar * scale) / 2 : 0;

  const overlay = drawing && (
    <>
      <Lines>
        <Guide y={drawing.line.top} tone="quiet" dashed />
        <Guide y={drawing.line.bottom} tone="quiet" dashed />
        <Guide
          x={drawing.content.left + (drawing.content.width * shown) / 100}
        />
        <Span
          vertical
          from={drawing.line.top}
          to={drawing.line.bottom}
          at={width - 44}
          tone="quiet"
        />
        <Span vertical from={middle - bar} to={middle + bar} at={width - 20} />
      </Lines>
      <Tag x={width - 44} y={drawing.line.top - 14} tone="quiet">
        line {round(drawing.line.height / scale)}
      </Tag>
      <Tag x={width - 8} y={drawing.line.bottom + 14} anchor="end">
        bar {round(drawing.bar)}
      </Tag>
    </>
  );
  return (
    <Drawing label="A placeholder and the content that replaces it">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: edge,
              paddingLeft: edge,
              // The content grows with the font size of the page.
              height: `calc(${edge * 2}px + ${6.5 * scale}rem)`,
            }}
          >
            {/* A part of each copy is always cut off, so the Tab key skips the
                button. */}
            <div
              inert
              // Without stretching, each copy keeps its own height.
              className="grid w-52 origin-top-left items-start"
              style={{ transform: `scale(${scale})` }}
            >
              <Profile
                loading={false}
                style={{ clipPath: getClip({ right: 100 - shown }) }}
              />
              <Profile loading style={{ clipPath: getClip({ left: shown }) }} />
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Content over its placeholder"
          min={0}
          max={100}
          value={shown}
          format={(value) => `${value}%`}
          onChange={setShown}
        />
        <DrawingStatus>
          {drawing && (
            <Result
              same={
                Math.abs(drawing.content.height - drawing.placeholder.height) <
                0.5
              }
              line={round(drawing.name.height / scale)}
              bar={round(drawing.bar)}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ProfileProps {
  loading: boolean;
  style: CSSProperties;
}

/** The same markup with its placeholders or with its content. */
function Profile({ loading, style }: ProfileProps) {
  return (
    <Skeleton
      data-copy
      loading={loading}
      // The drawing is about the sizes, so it stays still.
      $animate={false}
      className="grid justify-items-start gap-4 [grid-area:1/1]"
      style={style}
    >
      <div className="flex items-center gap-3">
        <SkeletonCircle className="size-10">
          <Avatar $size={10} $layer="brand" $hue="blue">
            ML
          </Avatar>
        </SkeletonCircle>
        <div>
          <p data-name className="text-lg/snug font-medium">
            <SkeletonLine className="w-20">Maya Li</SkeletonLine>
          </p>
          <p className="ak-ink-80 text-sm">
            <SkeletonLine className="w-16">Designer</SkeletonLine>
          </p>
        </div>
      </div>
      <SkeletonFill>
        <Button $layer="brand">
          <ButtonLabel>Follow</ButtonLabel>
        </Button>
      </SkeletonFill>
    </Skeleton>
  );
}

interface ResultProps {
  /** Whether the placeholder and the content have the same height. */
  same: boolean;
  line: number;
  bar: number;
}

/** Why the content takes the place of its placeholder without a jump. */
function Result({ same, line, bar }: ResultProps) {
  if (!same) return null;
  return (
    <>
      Both are equally tall, so nothing around them moves. The name takes a line
      of {line}px, and its bar is <Ink tone="space">{bar}px</Ink>, about as tall
      as the letters.
    </>
  );
}
