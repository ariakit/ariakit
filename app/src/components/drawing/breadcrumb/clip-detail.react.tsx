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
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLabel,
  BreadcrumbText,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Hidden, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const MARGIN = 32;
const MIN_WIDTH = 130;
const MAX_WIDTH = 400;

const names = ["Marketing and communication", "Campaigns"] as const;

export default function BreadcrumbClipDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [trailWidth, setTrailWidth] = useState(300);
  const stageWidth = useWidth(stageRef, 702);
  const stageRoom = stageWidth - MARGIN * 2;
  // The trail gets as large as its longest width allows. On a phone, it keeps
  // its size, and there's less room for it.
  const scale = Math.min(1.5, Math.max(1, stageRoom / MAX_WIDTH));
  const maxWidth = Math.min(MAX_WIDTH, Math.floor(stageRoom / scale));
  const width = Math.min(trailWidth, maxWidth);

  const drawing = useMeasure(stageRef, (stage) => {
    const list = stage.querySelector("ol");
    const page = list?.querySelector("[data-part=page]");
    if (!list || !page) return null;
    const row = getBox(list, stage);
    const labels = list.querySelectorAll(".ui-breadcrumb-label--truncate");
    return {
      row,
      labels: Array.from(labels, (label) => ({
        ...getBox(label, stage),
        // The rest of a name goes on below its line, where it doesn't show.
        clipped: label.scrollHeight > label.clientHeight,
      })),
      // Only the letters count, not the padding after them.
      cut: Math.max(0, getBox(page, stage).right - row.right),
    };
  });

  return (
    <Drawing label="A trail with less and less room">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing} scale={scale} />}
        >
          <div style={{ padding: `${MARGIN}px ${MARGIN}px 4.5rem` }}>
            {/* A transform doesn't change the room that the page keeps, so the
                box is as tall as the enlarged trail. */}
            <div style={{ height: `${2 * scale}rem` }}>
              <Breadcrumb
                // The site has a trail of its own.
                render={<div />}
                className="origin-top-left"
                style={{ width, transform: `scale(${scale})` }}
              >
                {names.map((name, index) => (
                  <BreadcrumbText key={name} separator={!!index}>
                    <BreadcrumbLabel $truncate>{name}</BreadcrumbLabel>
                  </BreadcrumbText>
                ))}
                {/* This drawing isn't about the page that shows it. */}
                <BreadcrumbCurrent separator aria-current={undefined}>
                  <BreadcrumbLabel data-part="page">Budget</BreadcrumbLabel>
                </BreadcrumbCurrent>
              </Breadcrumb>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Room for the trail"
          min={MIN_WIDTH}
          max={maxWidth}
          value={width}
          format={px}
          onChange={setTrailWidth}
        />
        <p role="status" className="ak-ink-80 min-h-10 text-sm">
          {drawing && <Result {...drawing} scale={scale} />}
        </p>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  row: Box;
  labels: (Box & { clipped: boolean })[];
  /** How much of the last name goes past the end of its row. */
  cut: number;
  scale: number;
}

function Result({ labels, cut, scale }: PlaceProps) {
  const [long, short] = labels;
  if (!long || !short) return null;
  if (cut > 1) {
    return (
      <>
        Each name still has a letter, and it can’t get shorter. The row cuts off
        the end of the trail.
      </>
    );
  }
  if (!long.clipped) {
    return <>There’s room for every name.</>;
  }
  if (!short.clipped) {
    return (
      <>
        “{names[0]}” gives up <Ink tone="space">its room</Ink> first. “
        {names[1]}” keeps all of its letters.
      </>
    );
  }
  return (
    <>
      Both names are <Ink tone="space">{px(long.width / scale)}</Ink> wide now,
      and they get shorter together. “Budget” stays whole.
    </>
  );
}

function Overlay({ row, labels, cut, scale }: PlaceProps) {
  const y = row.bottom + 14;
  return (
    <>
      <Lines>
        <Guide x={row.right} />
        {cut > 1 && (
          <Hidden
            box={{
              left: row.right,
              top: row.top,
              width: cut,
              height: row.height,
            }}
          />
        )}
        {labels.map(({ left, right, clipped }) => (
          <Span
            key={left}
            from={left}
            to={right}
            at={y}
            tone={clipped ? "space" : "quiet"}
          />
        ))}
      </Lines>
      {labels.map(({ left, right, width, clipped }) => (
        <Tag
          key={left}
          x={(left + right) / 2}
          y={y + 16}
          tone={clipped ? "space" : "quiet"}
        >
          {Math.round(width / scale)}
        </Tag>
      ))}
    </>
  );
}
