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
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import { useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, px, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type LineCount = "1" | "2";

const MIN_SIZE = 20;
const MAX_SIZE = 64;

const people = [
  { name: "Maya Rossi", initials: "MR", action: "Left a review" },
  { name: "Owen Park", initials: "OP", action: "Approved it" },
];

export default function MarkerDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(40);
  const [lines, setLines] = useState<LineCount>("1");
  const width = useWidth(stageRef, 702);
  const narrow = width < 480;
  const scale = narrow ? 1.25 : 2;
  const edge = narrow ? 24 : 40;

  const drawing = useMeasure(stageRef, (stage) => {
    const row = stage.querySelector("li");
    const marker = row?.querySelector(".ui-list-item-marker");
    const [first, second] = row?.querySelectorAll("p") ?? [];
    if (!row || !marker || !first || !second) return null;
    const last = lines === "2" ? second : first;
    const firstBox = getBox(first, stage);
    return {
      marker: getBox(marker, stage),
      // The lines of text that the marker belongs to.
      text: {
        ...firstBox,
        height: getBox(last, stage).bottom - firstBox.top,
      },
    };
  });
  const center = drawing ? (drawing.marker.top + drawing.marker.bottom) / 2 : 0;
  const above = drawing ? (drawing.text.top - drawing.marker.top) / scale : 0;

  const overlay = drawing && (
    <>
      <Lines>
        <Guide y={center} tone="guide" to={drawing.text.left} />
        <Outline box={drawing.marker} tone="guide" />
        <Outline box={drawing.text} tone="quiet" dashed />
        <Span
          from={drawing.marker.right}
          to={drawing.text.left}
          at={drawing.marker.bottom + 10}
        />
        {above >= 1 && (
          <Span
            vertical
            from={drawing.marker.top}
            to={drawing.text.top}
            at={drawing.text.left + 8}
          />
        )}
      </Lines>
      <Tag
        x={(drawing.marker.right + drawing.text.left) / 2}
        y={drawing.marker.bottom + 24}
      >
        {round((drawing.text.left - drawing.marker.right) / scale)}
      </Tag>
      {above >= 1 && (
        <Tag
          x={drawing.text.left + 14}
          y={(drawing.marker.top + drawing.text.top) / 2}
          anchor="start"
        >
          {round(above)}
        </Tag>
      )}
    </>
  );
  return (
    <Drawing label="The place of a marker beside the text of its row, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: edge,
              paddingLeft: edge,
              // The rows fit with the largest markers beside one line, so the
              // controls stay in place.
              height: `calc(${edge * 2 + MAX_SIZE * 1.5 * scale}px + ${5.5 * scale}rem)`,
            }}
          >
            <div
              className="w-72 origin-top-left"
              style={{ transform: `scale(${scale})` }}
            >
              <List
                aria-label="Activity"
                $marker="box"
                $markerSize={px(size)}
                $markerSpan={Number(lines)}
                $itemGap={0}
              >
                {people.map((person) => (
                  <ListItem
                    key={person.name}
                    icon={
                      <Avatar $layer="brand" $hue="blue">
                        {person.initials}
                      </Avatar>
                    }
                  >
                    <p className="font-medium">{person.name}</p>
                    <p className="ak-ink-80">{person.action}</p>
                  </ListItem>
                ))}
              </List>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Size of the marker"
          min={MIN_SIZE}
          max={MAX_SIZE}
          value={size}
          format={px}
          onChange={setSize}
        />
        <Choice
          label="Lines that the marker spans"
          value={lines}
          options={[
            { value: "1", label: "One line" },
            { value: "2", label: "Two lines" },
          ]}
          onChange={setLines}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && <Result lines={lines} above={round(above)} size={size} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  lines: LineCount;
  size: number;
  /** How far the marker goes over the top of its lines. */
  above: number;
}

/** What the row does to keep the marker on its lines. */
function Result({ lines, size, above }: ResultProps) {
  const text = lines === "1" ? "the first line" : "the first two lines";
  if (above <= 0) {
    return (
      <>
        The marker fits in {text}, so the row keeps its height. Both have the
        same center.
      </>
    );
  }
  return (
    <>
      A marker of {size}px is taller than {text}. The row adds{" "}
      <Ink tone="space">{above}px</Ink> above and below, so the centers still
      match.
    </>
  );
}
