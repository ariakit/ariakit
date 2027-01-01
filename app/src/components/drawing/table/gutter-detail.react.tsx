/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { useRef, useState } from "react";
import { Choice } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type Edges = "default" | "none" | "cover";

const PADDING = 4;

const orders = [
  { name: "Lamp", total: "$120" },
  { name: "Shelf", total: "$84" },
];

export default function GutterDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<Edges>("default");
  const width = useWidth(stageRef, 702);
  const narrow = width < 480;
  const scale = narrow ? 1 : 1.75;
  const edge = narrow ? 16 : 40;
  // The distance is marked below the card.
  const bottom = narrow ? 32 : 40;

  const drawing = useMeasure(stageRef, (stage) => {
    const card = stage.querySelector("[data-card]");
    const title = stage.querySelector("[data-title]");
    const text = stage.querySelector("[data-text]");
    const container = stage.querySelector(".ui-table-container");
    if (!card || !title || !text || !container) return null;
    return {
      card: getBox(card, stage),
      title: getBox(title, stage),
      text: getBox(text, stage),
      table: getBox(container, stage),
    };
  });
  const distance = drawing ? drawing.text.left - drawing.title.left : 0;
  const aligned = Math.abs(distance) < 0.5;

  const overlay = drawing && (
    <>
      <Lines>
        <Outline box={drawing.table} tone="quiet" dashed />
        <Guide x={drawing.title.left} tone="guide" />
        {!aligned && (
          <>
            <Guide
              x={drawing.text.left}
              tone="space"
              from={drawing.table.top}
            />
            <Span
              from={drawing.title.left}
              to={drawing.text.left}
              at={drawing.card.bottom + 14}
            />
          </>
        )}
      </Lines>
      {!aligned && (
        <Tag
          x={drawing.text.left + 6}
          y={drawing.card.bottom + 14}
          anchor="start"
        >
          {round(distance / scale)}
        </Tag>
      )}
      <Tag
        x={drawing.title.left + 6}
        y={drawing.card.top - 12}
        tone="guide"
        anchor="start"
      >
        title
      </Tag>
    </>
  );
  return (
    <Drawing label="A table in a card, with the line where the title starts">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: 40,
              paddingInline: edge,
              height: `calc(${40 + bottom}px + ${13.25 * scale}rem)`,
            }}
          >
            <div
              className="origin-top-left"
              style={{
                width: (width - edge * 2) / scale,
                transform: `scale(${scale})`,
              }}
            >
              <Frame
                data-card
                $layer
                $border
                $rounded="xl"
                $p={PADDING}
                className="grid gap-3"
              >
                {/* The page has its own headings. */}
                <p className="text-lg/snug font-medium">
                  <span data-title>Recent orders</span>
                </p>
                <Table
                  aria-label="Recent orders"
                  $borderBlock
                  $gutter={edges === "none" ? "none" : undefined}
                  container={{ $cover: edges === "cover" }}
                >
                  <TableRowGroup group="head">
                    <TableRow>
                      <TableCell>
                        <span data-text>Item</span>
                      </TableCell>
                      <TableCell numeric>Total</TableCell>
                    </TableRow>
                  </TableRowGroup>
                  <TableRowGroup>
                    {orders.map((order) => (
                      <TableRow key={order.name}>
                        <TableCell header="row" $weight="normal">
                          {order.name}
                        </TableCell>
                        <TableCell numeric>{order.total}</TableCell>
                      </TableRow>
                    ))}
                  </TableRowGroup>
                </Table>
              </Frame>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="justify-items-start">
        <Choice
          label="Edges of the table"
          value={edges}
          options={[
            { value: "default", label: "Default" },
            { value: "none", label: "No gutter" },
            { value: "cover", label: "Cover the card" },
          ]}
          onChange={setEdges}
        />
        <DrawingStatus>
          {drawing && (
            <Result
              edges={edges}
              aligned={aligned}
              distance={round(distance / scale)}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  edges: Edges;
  aligned: boolean;
  distance: number;
}

/** Where the text of the table starts, and where its rows end. */
function Result({ edges, aligned, distance }: ResultProps) {
  if (!aligned) {
    return (
      <>
        The text of the table starts <Ink tone="space">{distance}px</Ink> after
        the title. The lines of the rows start with the title.
      </>
    );
  }
  if (edges === "cover") {
    return "The text starts with the title, and the lines go from one edge of the card to the other.";
  }
  return "The text and the lines start with the title. A control in the first column has no room for its focus ring.";
}
