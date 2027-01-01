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
  Input,
  InputField,
  InputFieldContent,
  InputFieldGrid,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

type Align = "start" | "end";

/** The width of the grid in rem from which the labels are beside the fields. */
const STACK_WIDTH = 20;
const MIN_WIDTH = 14;
const MAX_WIDTH = 24;
const MARGIN = 16;
const TOP = 44;

const fields = [
  { name: "name", label: "Name", value: "Marta Oliveira" },
  { name: "email", label: "Billing email", value: "marta@example.com" },
];

export default function LabelsDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const [gridWidth, setGridWidth] = useState(MAX_WIDTH);
  const [align, setAlign] = useState<Align>("end");
  const width = useWidth(stageRef, 702);
  // The room of the widest grid, which grows with the font size of the page.
  const room = useWidth(roomRef, MAX_WIDTH * 16);
  const scale = Math.min(1.5, (width - 2 * MARGIN) / room);

  const drawing = useMeasure(stageRef, (stage) => {
    const grid = stage.querySelector(".ui-control-field-grid");
    if (!grid) return null;
    const rows = Array.from(
      stage.querySelectorAll(".ui-control-field"),
      (field) => {
        const label = field.querySelector("label");
        const input = field.querySelector("input");
        if (!label || !input) return null;
        // The label covers the space before its field with its padding.
        const range = document.createRange();
        range.selectNodeContents(label);
        const { paddingBottom } = getComputedStyle(label);
        const box = getBox(label, stage);
        const text = range.getBoundingClientRect();
        const origin = stage.getBoundingClientRect();
        return {
          label: {
            left: text.left - origin.left,
            right: text.right - origin.left,
            top: box.top,
            bottom: box.bottom - scale * Number.parseFloat(paddingBottom),
          },
          input: getBox(input, stage),
        };
      },
    );
    const [first, second] = rows;
    if (!first || !second) return null;
    return { grid: getBox(grid, stage), first, second };
  });
  const stacked =
    !!drawing && drawing.first.label.bottom <= drawing.first.input.top;

  const overlay = drawing && !stacked && (
    <>
      <Lines>
        {[drawing.first, drawing.second].map(({ label, input }, index) => (
          <Hatch
            key={index}
            box={{
              left: label.right,
              top: label.top,
              width: input.left - label.right,
              height: label.bottom - label.top,
            }}
          />
        ))}
        <Guide x={drawing.grid.left} dashed />
        <Guide x={drawing.first.input.left} dashed />
        <Span
          from={drawing.grid.left}
          to={drawing.first.input.left}
          at={20}
          tone="guide"
        />
      </Lines>
      <Tag
        x={(drawing.grid.left + drawing.first.input.left) / 2}
        y={20}
        tone="guide"
      >
        {round((drawing.first.input.left - drawing.grid.left) / scale)}
      </Tag>
    </>
  );
  return (
    <Drawing label="Labels beside their fields, or above them">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: TOP,
              paddingInline: `max(${MARGIN}px, (100% - ${room * scale}px) / 2)`,
              // The labels above their fields need the most height.
              height: `calc(${TOP + 24}px + ${10.75 * scale}rem)`,
            }}
          >
            <div
              ref={roomRef}
              className="w-96 origin-top-left"
              style={{ transform: `scale(${scale})` }}
            >
              <InputFieldGrid style={{ width: `${gridWidth}rem` }}>
                {fields.map(({ name, label, value }) => (
                  <InputField
                    key={name}
                    $orientation="horizontal"
                    $labelAlign={align}
                  >
                    <InputLabel htmlFor={`labels-drawing-${name}`}>
                      {label}
                    </InputLabel>
                    <InputFieldContent>
                      <Input
                        id={`labels-drawing-${name}`}
                        defaultValue={value}
                      />
                    </InputFieldContent>
                  </InputField>
                ))}
              </InputFieldGrid>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Width of the grid"
          min={MIN_WIDTH}
          max={MAX_WIDTH}
          stops={[STACK_WIDTH]}
          value={gridWidth}
          format={(value) => `${value}rem`}
          onChange={setGridWidth}
        />
        <Choice
          label="Side of the labels"
          value={align}
          options={[
            { value: "start", label: "Start" },
            { value: "end", label: "End" },
          ]}
          onChange={setAlign}
        />
        <DrawingStatus className="sm:col-span-full">
          {drawing && stacked && (
            <>
              The grid is narrower than {STACK_WIDTH}rem, so each label is above
              its field and starts at the same edge.
            </>
          )}
          {drawing && !stacked && (
            <>
              Both fields start{" "}
              <Ink tone="guide">
                {round((drawing.first.input.left - drawing.grid.left) / scale)}
                px
              </Ink>{" "}
              from the edge. The column fits its longest label, “Billing email”.
            </>
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
