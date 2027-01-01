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
  Composite,
  CompositeItem,
  CompositeProvider,
  CompositeRow,
  useCompositeStore,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { formatList } from "../format.ts";
import { HeardBar, HeardText } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { Arrow, Ink, Lines, Outline, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const rows = [
  { Euro: "€", Pound: "£", Yen: "¥", Cent: "¢" },
  { Copyright: "©", Registered: "®", Trademark: "™", Degree: "°" },
  { Plus: "+", Minus: "−", Times: "×", Divide: "÷" },
];

/** The space between an arrow and the items at its ends. */
const SPACE = 3;

const keys = [
  { key: "right", name: "Right", vertical: false, sign: 1 },
  { key: "left", name: "Left", vertical: false, sign: -1 },
  { key: "down", name: "Down", vertical: true, sign: 1 },
  { key: "up", name: "Up", vertical: true, sign: -1 },
] as const;

type ArrowKey = (typeof keys)[number];

interface Item {
  name: string;
  box: Box;
}

interface PlaceProps {
  grid: Box;
  /** The space between two items. */
  gap: number;
  active: Item;
  /** Where each key goes, or `null` for a key that stops at the active item. */
  targets: Record<ArrowKey["key"], Item | null>;
}

function getItemId(name: string) {
  return `composite-drawing-${name}`;
}

export default function CompositeKeysDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [focusWrap, setFocusWrap] = useState(true);
  const [focusLoop, setFocusLoop] = useState(false);
  const composite = useCompositeStore({
    // The end of a row, where the two props make a difference.
    defaultActiveId: getItemId("Degree"),
    focusWrap,
    focusLoop,
  });

  const drawing = useMeasure(stageRef, (stage) => {
    const grid = stage.querySelector("[role=grid]");
    if (!grid) return null;
    const read = (id?: string | null) => {
      const item = id && grid.querySelector(`#${id}`);
      if (!item) return null;
      return { name: item.ariaLabel ?? "", box: getBox(item, stage) };
    };
    const { activeId } = composite.getState();
    const activeItem = composite.item(activeId)?.element;
    const active = read(activeId);
    if (!active || !activeItem) return null;
    const place: PlaceProps = {
      grid: getBox(grid, stage),
      gap: Number.parseFloat(getComputedStyle(grid).rowGap) || 0,
      active,
      targets: {
        right: read(composite.next()),
        left: read(composite.previous()),
        down: read(composite.down()),
        up: read(composite.up()),
      },
    };
    return {
      place,
      heardGrid: readHeard(grid),
      heard: readHeard(activeItem),
    };
  });

  return (
    <Drawing label="Where each arrow key goes in a grid, and what a screen reader gets">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <Overlay {...drawing.place} />}
        >
          <div className="@container">
            {/* The sizes follow the stage, so the arrows also have room on a
                phone with a larger font. */}
            <div className="flex justify-center py-(--gap) [--gap:min(2.75rem,9cqw)] [--item:min(3rem,12cqw)]">
              <CompositeProvider store={composite}>
                <Composite
                  role="grid"
                  aria-label="Grid of symbols"
                  className="my-2 grid gap-(--gap)"
                >
                  {rows.map((row, index) => (
                    <CompositeRow
                      key={index}
                      role="row"
                      className="grid grid-cols-[repeat(4,var(--item))] gap-(--gap)"
                    >
                      {Object.entries(row).map(([name, symbol]) => (
                        <CompositeItem
                          key={name}
                          id={getItemId(name)}
                          role="gridcell"
                          aria-label={name}
                          {...button.jsx({
                            $lightnessPush: true,
                            $p: "none",
                            className: "grid h-(--item) place-content-center",
                          })}
                        >
                          {symbol}
                        </CompositeItem>
                      ))}
                    </CompositeRow>
                  ))}
                </Composite>
              </CompositeProvider>
            </div>
          </div>
        </Stage>
        {/* On a phone, the grid and the item have a line each. */}
        <HeardBar className="max-sm:min-h-[2lh]">
          {drawing && (
            <>
              <HeardText heard={drawing.heardGrid} quiet />
              <HeardText heard={drawing.heard} />
            </>
          )}
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch
            label="focusWrap"
            checked={focusWrap}
            onChange={setFocusWrap}
          />
          <Switch
            label="focusLoop"
            checked={focusLoop}
            onChange={setFocusLoop}
          />
        </div>
        <DrawingStatus>
          {drawing && <Result {...drawing.place} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

function Result({ active, targets }: PlaceProps) {
  const moves = keys
    .filter(({ key }) => targets[key])
    .map(({ key, name }, index) => {
      return `${name} ${index ? "to" : "goes to"} ${targets[key]?.name}`;
    });
  const stops = keys.filter(({ key }) => !targets[key]);
  return (
    <>
      From <Ink tone="guide">{active.name}</Ink>, {formatList(moves)}.
      {stops.length > 0 && (
        <>
          {" "}
          {formatList(stops.map(({ name }) => name))}{" "}
          {stops.length === 1 ? "stops" : "stop"} here.
        </>
      )}
    </>
  );
}

/** The sides of a box along the axis of a key, and its middle across it. */
function getSides(box: Box, vertical: boolean) {
  if (vertical) {
    return {
      start: box.top,
      end: box.bottom,
      size: box.width,
      middle: (box.left + box.right) / 2,
    };
  }
  return {
    start: box.left,
    end: box.right,
    size: box.height,
    middle: (box.top + box.bottom) / 2,
  };
}

interface KeyMarkProps extends PlaceProps {
  arrowKey: ArrowKey;
}

/**
 * Returns the line from the active item to where a key goes. At an edge of the
 * grid, it goes back through the space beside the row or the column, and then
 * it also has a label. For a key that stops, it only leaves the item.
 */
function getWay({ grid, gap, active, targets, arrowKey }: KeyMarkProps) {
  const { key, vertical, sign } = arrowKey;
  const target = targets[key];
  const isForward = sign === 1;
  const from = getSides(active.box, vertical);
  const edges = getSides(grid, vertical);
  const toPoint = (along: number, across: number) =>
    vertical ? { x: across, y: along } : { x: along, y: across };
  const exit = (isForward ? from.end : from.start) + sign * SPACE;
  const start = toPoint(exit, from.middle);
  if (!target) {
    return { points: [start, toPoint(exit + sign * (gap / 3), from.middle)] };
  }
  const to = getSides(target.box, vertical);
  const entry = (isForward ? to.start : to.end) - sign * SPACE;
  const end = toPoint(entry, to.middle);
  if ((entry - exit) * sign > 0) {
    return { points: [start, end] };
  }
  // Away from the lines between the items, so the ways of two keys never cover
  // each other.
  const margin = gap * 0.75;
  const out = (isForward ? edges.end : edges.start) + sign * margin;
  const back = (isForward ? edges.start : edges.end) - sign * margin;
  const lane = from.middle + (sign * (from.size + gap)) / 2;
  // The label of a column is between two rows, because it can be wider than the
  // space between two columns. It is away from the rows beside the active item,
  // where the way of another key can be.
  const far = isForward ? edges.start : edges.end;
  const row = far + sign * (to.end - to.start + gap / 2);
  return {
    points: [
      start,
      toPoint(out, from.middle),
      toPoint(out, lane),
      toPoint(back, lane),
      toPoint(back, to.middle),
      end,
    ],
    label: toPoint(vertical ? row : (edges.start + edges.end) / 2, lane),
  };
}

/** A line that ends at a bar, for a key that goes nowhere. */
function Stop({ arrowKey, ...props }: KeyMarkProps) {
  const [start, end] = getWay({ ...props, arrowKey }).points;
  if (!start || !end) return null;
  const bar = arrowKey.vertical ? "m-4 0h8" : "m0 -4v8";
  return (
    <path
      d={`M${start.x} ${start.y}L${end.x} ${end.y}${bar}`}
      fill="none"
      className="stroke-current opacity-50"
    />
  );
}

function Overlay(props: PlaceProps) {
  return (
    <>
      <Lines>
        <Outline box={props.active.box} radius={8} />
        {keys.map((arrowKey) => {
          const markProps = { ...props, arrowKey };
          if (!props.targets[arrowKey.key]) {
            return <Stop key={arrowKey.key} {...markProps} />;
          }
          const { points } = getWay(markProps);
          return <Arrow key={arrowKey.key} points={points} />;
        })}
      </Lines>
      {keys.map((arrowKey) => {
        const { label } = getWay({ ...props, arrowKey });
        if (!label) return null;
        return (
          <Tag key={arrowKey.key} {...label}>
            {arrowKey.name}
          </Tag>
        );
      })}
    </>
  );
}
