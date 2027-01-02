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
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Table,
  TableCell,
  TableCellSlot,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { IconFileText, IconPencil } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Choice, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import type { Box } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type Content = "icon" | "badge" | "button";

const EDGE = 40;

const contents = {
  icon: {
    label: "Icon",
    slot: {},
    element: <IconFileText aria-hidden size={16} />,
  },
  badge: {
    label: "Badge",
    slot: { $kind: "box" },
    element: (
      <Badge>
        <BadgeLabel>Active</BadgeLabel>
      </Badge>
    ),
  },
  button: {
    label: "Icon button",
    slot: { $kind: "box", $aspect: "square" },
    element: (
      <Button $layer $p={1} aria-label="Edit">
        <ButtonSlot>
          <IconPencil aria-hidden />
        </ButtonSlot>
      </Button>
    ),
  },
} as const;

/** The distances from the lines of a cell to what is in it. */
function getDistances(cell: Box, content: Box, scale: number) {
  return {
    side: (content.left - cell.left) / scale,
    // The line above a row is a part of the height of the row before it.
    top: (content.top - cell.top) / scale,
  };
}

export default function CellDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<Content>("icon");
  const [slot, setSlot] = useState(true);
  const width = useWidth(stageRef, 702);
  const scale = width < 480 ? 2 : 3;
  const { slot: slotProps, element } = contents[content];

  const drawing = useMeasure(stageRef, (stage) => {
    const [text, other] = stage.querySelectorAll("td");
    const letter = text?.querySelector("[data-letter]");
    const target = other?.querySelector("svg, .ui-badge, .ui-button");
    if (!text || !other || !letter || !target) return null;
    const cells = { text: getBox(text, stage), other: getBox(other, stage) };
    const boxes = { text: getBox(letter, stage), other: getBox(target, stage) };
    return {
      cells,
      boxes,
      text: getDistances(cells.text, boxes.text, scale),
      other: getDistances(cells.other, boxes.other, scale),
      // Without the line below the first row, which the last row doesn't have.
      taller: other.clientHeight - text.clientHeight,
    };
  });

  const overlay = drawing && (
    <>
      <Lines>
        <Guide x={drawing.boxes.text.left} tone="quiet" dashed />
        <Outline box={drawing.boxes.other} tone="guide" />
        <CellSpans cell={drawing.cells.text} content={drawing.boxes.text} />
        <CellSpans cell={drawing.cells.other} content={drawing.boxes.other} />
      </Lines>
      <CellTags
        cell={drawing.cells.text}
        content={drawing.boxes.text}
        {...drawing.text}
      />
      <CellTags
        cell={drawing.cells.other}
        content={drawing.boxes.other}
        {...drawing.other}
      />
    </>
  );
  return (
    <Drawing label="The distances around the content of a table cell, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: EDGE,
              paddingLeft: EDGE,
              // The rows grow with the font size of the page.
              height: `calc(${EDGE}px + ${7.5 * scale}rem)`,
            }}
          >
            {/* The button is only a shape here, so the Tab key skips it. */}
            <div
              inert
              className="w-96 origin-top-left"
              style={{ transform: `scale(${scale})` }}
            >
              <Table
                aria-label="Files"
                $borderBlock
                container={{ $border: true }}
              >
                <TableRowGroup>
                  <TableRow $hover={false}>
                    <TableCell>
                      {/* A box as tall as the capitals, from the line that the
                          letters stand on. */}
                      <span data-letter className="inline-block h-[1cap] w-0" />
                      Handbook
                    </TableCell>
                  </TableRow>
                  <TableRow $hover={false}>
                    <TableCell>
                      {slot ? (
                        <TableCellSlot {...slotProps}>{element}</TableCellSlot>
                      ) : (
                        element
                      )}
                    </TableCell>
                  </TableRow>
                </TableRowGroup>
              </Table>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-center sm:grid-cols-[auto_1fr]">
        <Choice
          label="Content of the cell"
          value={content}
          options={[
            { value: "icon", label: contents.icon.label },
            { value: "badge", label: contents.badge.label },
            { value: "button", label: contents.button.label },
          ]}
          onChange={setContent}
        />
        <Switch label="In a slot" checked={slot} onChange={setSlot} />
        <DrawingStatus className="sm:col-span-full">
          {drawing && (
            <Result
              name={contents[content].label.toLowerCase()}
              slot={slot}
              side={drawing.other.side}
              top={drawing.other.top}
              taller={Math.round(drawing.taller)}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface CellMarksProps {
  cell: Box;
  content: Box;
}

function CellSpans({ cell, content }: CellMarksProps) {
  return (
    <>
      <Span
        from={cell.left}
        to={content.left}
        at={(content.top + content.bottom) / 2}
      />
      <Span vertical from={cell.top} to={content.top} at={content.left + 12} />
    </>
  );
}

function CellTags({
  cell,
  content,
  side,
  top,
}: CellMarksProps & { side: number; top: number }) {
  return (
    <>
      <Tag
        x={(cell.left + content.left) / 2}
        y={(content.top + content.bottom) / 2 + 14}
      >
        {round(side)}
      </Tag>
      <Tag
        x={content.left + 18}
        y={(cell.top + content.top) / 2}
        anchor="start"
      >
        {round(top)}
      </Tag>
    </>
  );
}

interface ResultProps {
  name: string;
  slot: boolean;
  side: number;
  top: number;
  taller: number;
}

/** Where the content of the second row is. */
function Result({ name, slot, side, top, taller }: ResultProps) {
  const sideSize = <Ink tone="space">{round(side)}px</Ink>;
  const topSize = <Ink tone="space">{round(top)}px</Ink>;
  if (slot) {
    return (
      <>
        The slot moves the {name} into the side padding: {sideSize} from the
        side and {topSize} from the top.
      </>
    );
  }
  return (
    <>
      Without a slot, the {name} starts where the text does: {sideSize} from the
      side, but {topSize} from the top.
      {taller !== 0 &&
        ` The row is also ${Math.abs(taller)}px ${taller > 0 ? "taller" : "shorter"} than the one with text.`}
    </>
  );
}
