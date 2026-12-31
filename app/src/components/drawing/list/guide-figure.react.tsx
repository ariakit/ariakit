/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import { useRef, useState } from "react";
import { Drawing, DrawingBox } from "../drawing.react.tsx";
import { Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Parts } from "../parts.react.tsx";
import { Stage } from "../stage.react.tsx";

type Part = "gap" | "line" | "in" | "out";

const MAX_WIDTH = 320;

/** Finds a piece of the guide that a row draws, and not one of its rows. */
function getPiece(row: Element, piece: "line" | "in" | "out") {
  return row.querySelector(`:scope > .ui-list-item-guide--piece-${piece}`);
}

/** Reads how much of the ends of a line a clip cuts off. */
function getCut(line: Element) {
  const values = getComputedStyle(line).clipPath.match(/-?[\d.]+/g) ?? [];
  const [top = 0, , bottom = top] = values.map(Number);
  return { top, bottom };
}

export default function GuideFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>("gap");
  const width = useWidth(stageRef, 814);
  const narrow = width < 480;
  // The rows of a phone keep each text on one line at this scale.
  const scale = narrow ? 1 : 2;
  const edge = narrow ? 24 : 48;

  const drawing = useMeasure(stageRef, (stage) => {
    // The merge has the two rows of the branch in it.
    const [, first, last, next, end] = stage.querySelectorAll("li");
    if (!first || !last || !next || !end) return null;
    const line = getPiece(next, "line");
    const bendIn = getPiece(first, "in");
    const bendOut = getPiece(last, "out");
    const marker = next.querySelector(".ui-list-item-marker");
    const endMarker = end.querySelector(".ui-list-item-marker");
    if (!line || !bendIn || !bendOut || !marker || !endMarker) return null;
    const lineBox = getBox(line, stage);
    // The piece goes from one center to the other, and a clip cuts it off
    // around the markers.
    const cut = getCut(line);
    return {
      line: lineBox,
      gaps: [
        {
          from: getBox(marker, stage).bottom,
          to: lineBox.top + cut.top * scale,
        },
        {
          from: lineBox.bottom - cut.bottom * scale,
          to: getBox(endMarker, stage).top,
        },
      ],
      bends: { in: getBox(bendIn, stage), out: getBox(bendOut, stage) },
      // The row that draws each piece.
      rows: {
        line: getBox(next, stage),
        gap: null,
        in: getBox(first, stage),
        out: getBox(last, stage),
      },
    };
  });
  const row = drawing?.rows[part];
  const [firstGap] = drawing?.gaps ?? [];
  const gap = firstGap ? round((firstGap.to - firstGap.from) / scale) : 0;

  const overlay = drawing && (
    <>
      <Lines>
        {row && <Outline box={row} tone="quiet" dashed />}
        {part === "line" && (
          <Span
            vertical
            from={drawing.line.top}
            to={drawing.line.bottom}
            at={drawing.line.left - 14}
          />
        )}
        {part === "in" && <Outline box={drawing.bends.in} tone="space" />}
        {part === "out" && <Outline box={drawing.bends.out} tone="space" />}
        {part === "gap" &&
          drawing.gaps.map(({ from, to }) => (
            <Span
              key={from}
              vertical
              from={from}
              to={to}
              at={drawing.line.left - 14}
            />
          ))}
      </Lines>
      {part === "gap" &&
        drawing.gaps.map(({ from, to }) => (
          <Tag
            key={from}
            x={drawing.line.left - 20}
            y={(from + to) / 2}
            anchor="end"
          >
            {round((to - from) / scale)}
          </Tag>
        ))}
    </>
  );
  return (
    <Drawing label="The guide of a list with a branch, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: edge,
              paddingLeft: edge,
              // The rows grow with the font size of the page.
              height: `calc(${edge * 2}px + ${10 * scale}rem)`,
            }}
          >
            <div
              className="origin-top-left"
              style={{
                width: Math.min(MAX_WIDTH, (width - edge * 2) / scale),
                transform: `scale(${scale})`,
              }}
            >
              <List aria-label="Commits" guide={{ $edge: "brand" }} $gap={0}>
                <ListItem>
                  Merge dark mode
                  <List $branch guide={{ $edge: "success" }}>
                    <ListItem>Add a switch</ListItem>
                    <ListItem>Add colors</ListItem>
                  </List>
                </ListItem>
                <ListItem>Fix a typo</ListItem>
                <ListItem>First commit</ListItem>
              </List>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <Parts
        label="Pieces of the guide"
        value={part}
        onChange={setPart}
        parts={[
          {
            id: "gap",
            name: "Gap",
            value: gap ? `${gap}px` : undefined,
            text: "The line stops before a marker and starts again after it. So the space around a marker shows what is behind the list, and no color has to cover the line.",
          },
          {
            id: "line",
            name: "Line",
            text: "Each row draws it from its own marker to the next one, so a row can give its piece a color or dashes. The last row draws none.",
          },
          {
            id: "in",
            name: "Out of the parent",
            text: "The first row of a branch draws this bend. It starts one row higher, just below the marker of the parent row.",
          },
          {
            id: "out",
            name: "Back to the parent",
            text: "The last row of a branch draws this one. It ends one row lower, at the next marker of the parent list.",
          },
        ]}
      />
    </Drawing>
  );
}
