/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { comboboxItem, comboboxPopover } from "@ariakit/ui/styles/combobox";
import { cx } from "clava";
import type { ReactNode } from "react";
import { HeardBar, HeardLines } from "./heard.react.tsx";
import type { Heard } from "./heard.ts";
import { KeyArrows } from "./key-arrows.react.tsx";
import type { KeyMoves } from "./key-arrows.react.tsx";
import { Arrow, Lines, Outline, Tag } from "./marks.react.tsx";
import { getBox, getRadius } from "./measure.ts";
import type { Box } from "./measure.ts";

/** The space between an arrow and the parts at its ends. */
const SPACE = 4;

/** How far the lane of a way is from the list. */
const LANE = 14;

/** The height of a label. */
const LINE = 16;

/**
 * The props of a popup that opens over its `ClosedList`. It stays at this place
 * and has its full height also near the end of the window, because the drawing
 * keeps room for it.
 */
export const listPopoverProps = {
  gutter: 8,
  shift: 0,
  flip: false,
  slide: false,
  ...comboboxPopover.jsx({
    className: "max-h-none w-(--list-width) max-w-none min-w-0",
  }),
};

export interface ListColumnProps {
  children?: ReactNode;
}

/** The column of a list and its control, with room for the arrows beside it. */
export function ListColumn({ children }: ListColumnProps) {
  return (
    <div className="@container">
      {/* The arrows between the items are at the end of the list, and they need
          a little more room on a phone than the ones at the start. The marks
          are above the popup. */}
      <div className="isolate flex justify-center pe-4 pt-6 pb-10 [--list-width:min(10rem,44cqw)]">
        <div className="grid w-(--list-width) grid-cols-[minmax(0,1fr)]">
          {children}
        </div>
      </div>
    </div>
  );
}

/** A box with the radius of its corners, for an outline around it. */
export interface RoundBox extends Box {
  radius: number;
}

export function getRoundBox(element: Element, stage: HTMLElement): RoundBox {
  return { ...getBox(element, stage), radius: getRadius(element) };
}

/** The place of a list that may be closed, and of its items. */
export interface ListPlaces {
  list: RoundBox;
  items: Record<string, Box>;
}

export interface ClosedListProps {
  names: string[];
  disabledName?: string;
  open: boolean;
}

/**
 * Shows where the list of a closed popup opens, and keeps the room for it. The
 * popup opens over it at the same place, so the marks can read their places
 * from here, also while the popup fades in. Its margin is the gutter of the
 * popup, in the same unit, so larger text doesn't move them apart.
 */
export function ClosedList({ names, disabledName, open }: ClosedListProps) {
  return (
    <div
      aria-hidden
      data-list-place
      data-open=""
      {...comboboxPopover.jsx({
        $shadow: "none",
        className: cx(
          "pointer-events-none relative z-auto mt-[8px] min-w-0 transition-none",
          open ? "invisible" : "opacity-50",
        ),
      })}
    >
      {names.map((name) => (
        <div
          key={name}
          data-item-place={name}
          aria-disabled={name === disabledName || undefined}
          {...comboboxItem.jsx()}
        >
          {name}
        </div>
      ))}
    </div>
  );
}

export function getListPlaces(stage: HTMLElement): ListPlaces | null {
  const list = stage.querySelector("[data-list-place]");
  if (!list) return null;
  const items: Record<string, Box> = {};
  for (const item of list.querySelectorAll<HTMLElement>("[data-item-place]")) {
    items[item.dataset.itemPlace ?? ""] = getBox(item, stage);
  }
  return { list: getRoundBox(list, stage), items };
}

/** Returns the place of an item, for the arrows between the items. */
export function getItemPlace(item: Element) {
  // The text of a select button is the same as the one of its item.
  if (!item.matches("[role=option], [role=menuitem]")) return item;
  const stageItem = item
    .closest("[data-drawing-box]")
    ?.querySelector(`[data-item-place="${item.textContent}"]`);
  return stageItem ?? item;
}

/**
 * Finds an item to show that a letter goes to the item that starts with it. It
 * is one that no other key goes to, after the current item or before it.
 */
export function getLetterTarget(
  names: string[],
  current: string,
  others: Array<string | undefined> = [],
) {
  const index = names.indexOf(current);
  const isFree = (name: string) => name !== current && !others.includes(name);
  return (
    names.slice(index + 1).find(isFree) ?? names.slice(0, index).find(isFree)
  );
}

/** A way between the list and the control that opens it. */
export interface ListWay {
  /** The keys that go to the same place. */
  keys: string[];
  from: Box;
  to: Box;
  /** The side of the list that the way is on, the start by default. */
  side?: "start" | "end";
}

function getMiddle(box: Box) {
  return (box.top + box.bottom) / 2;
}

function getWay(list: Box, { from, to, side = "start" }: ListWay) {
  const sign = side === "end" ? 1 : -1;
  const edge = side === "end" ? "right" : "left";
  const lane = list[edge] + sign * LANE;
  const end = getMiddle(to);
  // Away from the middle, where the way would be on the line of another key.
  const start = getMiddle(from) + Math.sign(end - getMiddle(from)) * 9;
  return {
    points: [
      { x: from[edge] + sign * SPACE, y: start },
      { x: lane, y: start },
      { x: lane, y: end },
      { x: to[edge] + sign * SPACE, y: end },
    ],
    label: {
      x: lane + sign * SPACE,
      y: (start + end) / 2,
      anchor: side === "end" ? ("start" as const) : ("end" as const),
    },
  };
}

export interface ListOverlayProps {
  /** The element that has the focus. An active item shows that itself. */
  focus?: RoundBox;
  list: RoundBox;
  open: boolean;
  /** The ways between the list and its control. */
  ways?: ListWay[];
  /** The ways between the items. */
  moves?: KeyMoves | null;
}

/** The ways of the keys beside a list, and the element that they start at. */
export function ListOverlay({
  focus,
  list,
  open,
  ways = [],
  moves,
}: ListOverlayProps) {
  const lines = ways.map((way) => ({ ...way, ...getWay(list, way) }));
  return (
    <>
      <Lines>
        {focus && <Outline box={focus} radius={focus.radius} />}
        {!open && (
          <Outline box={list} tone="quiet" dashed radius={list.radius} />
        )}
        {lines.map(({ keys, points }) => (
          <Arrow key={keys.join()} points={points} />
        ))}
      </Lines>
      {lines.map(({ keys, label }) =>
        // One line for each key, because there's little room beside the list on
        // a phone.
        keys.map((key, index) => (
          <Tag
            key={key}
            x={label.x}
            y={label.y + (index - (keys.length - 1) / 2) * LINE}
            anchor={label.anchor}
            surface={false}
          >
            {key}
          </Tag>
        )),
      )}
      {moves && <KeyArrows {...moves} />}
    </>
  );
}

export interface ListHeardProps {
  /** The list around the item, while it's open. */
  around?: Heard | null;
  heard?: Heard | null;
  /** The longest lines of each state, which keep room for them. */
  longest: Heard[][];
}

/** The line below a list with what a screen reader reads. */
export function ListHeard({ around, heard, longest }: ListHeardProps) {
  const lines = [around, heard].filter((line) => line != null);
  return (
    <HeardBar>
      <HeardLines heard={lines} longest={longest} />
    </HeardBar>
  );
}
