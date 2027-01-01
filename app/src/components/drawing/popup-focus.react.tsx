/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { PopoverOptions } from "@ariakit/react";
import { floatingFrame } from "@ariakit/ui/styles/floating-frame";
import { cx } from "clava";
import type { ReactNode, RefObject, SyntheticEvent } from "react";
import { HeardText } from "./heard.react.tsx";
import type { Heard } from "./heard.ts";
import { readHeard } from "./heard.ts";
import { Arrow, Lines, Outline, Tag } from "./marks.react.tsx";
import type { Box } from "./measure.ts";
import { getBox, getRadius } from "./measure.ts";

/** The space between an arrow and the parts at its ends. */
const SPACE = 5;

/** The space between a popup and the arrow that goes around it. */
const LANE = 18;

/** A key, and the way that the focus goes with it. */
export interface FocusWay {
  /** The name of the key. */
  name: string;
  points: { x: number; y: number }[];
  label: { x: number; y: number };
}

export interface RoundBox extends Box {
  radius: number;
}

/** Reads the box of an element and the radius of its corners. */
export function getRoundBox(element: Element, stage: HTMLElement): RoundBox {
  return { ...getBox(element, stage), radius: getRadius(element) };
}

/** Reads the box of an element, unless the element shows its own focus ring. */
export function getFocusedBox(element: Element, stage: HTMLElement) {
  if (element.matches(":focus-visible")) return null;
  return getRoundBox(element, stage);
}

/**
 * Finds a popup by its ID, its control, and the element with the focus. Before
 * a person uses the drawing, the focus starts on the control. While the popup
 * is open, a person can also use the switches below the drawing. Then the last
 * element in the popup, which the ref keeps, still counts as the one with the
 * focus.
 */
export function readPopup(
  stage: HTMLElement,
  id: string,
  lastRef: RefObject<Element | null>,
) {
  const popup = stage.querySelector(`#${id}`);
  const control = stage.querySelector(`#${id}-control`);
  // The same order as in Ariakit. Nothing in a closed popup can take the focus,
  // so the function of Ariakit wouldn't find the element there.
  const initial =
    popup?.querySelector("[data-autofocus=true]") ??
    popup?.querySelector("a[href], button, input, textarea");
  if (!popup || !control || !initial) return null;
  const { activeElement } = stage.ownerDocument;
  const open = popup.hasAttribute("data-open");
  const getFocused = () => {
    if (!open) return control;
    if (popup.contains(activeElement)) return activeElement ?? control;
    if (stage.contains(activeElement)) return control;
    if (popup.contains(lastRef.current)) return lastRef.current ?? control;
    return control;
  };
  const focused = getFocused();
  lastRef.current = focused;
  return {
    popup,
    control,
    /** The element that gets the focus when the popup opens. */
    initial,
    focused,
    open,
    /** Whether the focus is in the popup, or on the popup itself. */
    inside: popup.contains(focused),
    /** Whether the popup itself has the focus, such as after a click on it. */
    onPopup: focused === popup,
  };
}

/** Reads the popup around the element with the focus, and then the element. */
export function readHeardIn(popup: Element, focused: Element) {
  const heard = readHeard(focused);
  const isIn = focused !== popup && popup.contains(focused);
  if (!isIn) return [heard];
  return [readHeard(popup), heard];
}

function getMiddle(from: number, to: number) {
  return (from + to) / 2;
}

interface WayAroundParams {
  name: string;
  from: Box;
  to: Box;
  popup: Box;
  side: "left" | "right";
  /** The font size of the page, which the label grows with. */
  rem: number;
}

/**
 * Returns the way around a popup, between the control above it and an element
 * in it.
 */
export function getWayAround({
  name,
  from,
  to,
  popup,
  side,
  rem,
}: WayAroundParams) {
  const sign = side === "left" ? -1 : 1;
  const lane = popup[side] + sign * LANE;
  const start = {
    x: from[side] + sign * SPACE,
    y: getMiddle(from.top, from.bottom),
  };
  const end = {
    x: to[side] + sign * SPACE,
    y: getMiddle(to.top, to.bottom),
  };
  const isDown = start.y < end.y;
  const control = isDown ? from : to;
  const corner = isDown ? start : end;
  // The label is on the line beside the control, where it covers nothing. When
  // the line is too short, such as on a phone, it's between the control and the
  // popup.
  const width = (name.length * 0.6 * 0.6875 + 0.5) * rem;
  const hasRoom = Math.abs(lane - corner.x) > width + 24;
  const way: FocusWay = {
    name,
    points: [start, { x: lane, y: start.y }, { x: lane, y: end.y }, end],
    label: hasRoom
      ? { x: getMiddle(corner.x, lane), y: corner.y }
      : {
          // Most of it is over the popup, because the lane is at the edge.
          x: lane - sign * (width / 2 - 10),
          y: getMiddle(control.bottom, popup.top),
        },
  };
  return way;
}

/** Returns the way straight down from an element in a popup to one below it. */
export function getWayDown(name: string, from: Box, to: Box) {
  const x = getMiddle(from.left, from.right);
  const way: FocusWay = {
    name,
    points: [
      { x, y: from.bottom + SPACE },
      { x, y: to.top - SPACE },
    ],
    label: { x, y: to.top - 24 },
  };
  return way;
}

/** Returns the way over the top from one element to the one beside it. */
export function getWayOver(name: string, from: Box, to: Box) {
  const start = { x: getMiddle(from.left, from.right), y: from.top - SPACE };
  const end = { x: getMiddle(to.left, to.right), y: to.top - SPACE };
  const lane = Math.min(start.y, end.y) - 18;
  const way: FocusWay = {
    name,
    points: [start, { x: start.x, y: lane }, { x: end.x, y: lane }, end],
    label: { x: getMiddle(start.x, end.x), y: lane },
  };
  return way;
}

/**
 * Returns the way of a key that leaves the focus where it is, as a loop above
 * or below the element.
 */
export function getWayBack(name: string, box: Box, side: "top" | "bottom") {
  const x = getMiddle(box.left, box.right);
  const sign = side === "top" ? -1 : 1;
  const start = box[side] + sign * SPACE;
  const lane = start + sign * 18;
  const way: FocusWay = {
    name,
    points: [
      { x: x - 10, y: start },
      { x: x - 10, y: lane },
      { x: x + 10, y: lane },
      { x: x + 10, y: start },
    ],
    // The loop is too narrow for a label on its line.
    label: { x, y: lane + sign * 12 },
  };
  return way;
}

/** Returns an outline with a little space between it and its box. */
function getOutline({ left, top, width, height, radius }: RoundBox) {
  const space = 3;
  return {
    box: {
      left: left - space,
      top: top - space,
      width: width + space * 2,
      height: height + space * 2,
    },
    radius: radius + space,
  };
}

export interface FocusMarksProps {
  /** The element with the focus, unless it shows its own focus ring. */
  focused: RoundBox | null;
  /** The element that gets the focus next, while it can't have it yet. */
  target?: RoundBox | null;
  ways: FocusWay[];
}

/** The element with the focus, and an arrow for each key that moves it. */
export function FocusMarks({ focused, target, ways }: FocusMarksProps) {
  return (
    <>
      <Lines>
        {focused && <Outline {...getOutline(focused)} />}
        {target && <Outline {...getOutline(target)} dashed />}
        {ways.map(({ name, points }) => (
          <Arrow key={name} points={points} />
        ))}
      </Lines>
      {ways.map(({ name, label }) => (
        <Tag key={name} {...label}>
          {name}
        </Tag>
      ))}
    </>
  );
}

export interface PopupPlaceProps {
  /** Whether the popup in it is open. */
  open: boolean;
  children?: ReactNode;
}

/**
 * The place of a popup that stays on the stage while it's closed. Nothing in a
 * closed popup works. Ariakit sets `inert` on the popup itself while it closes,
 * so the one of the drawing is around it.
 */
export function PopupPlace({ open, children }: PopupPlaceProps) {
  return (
    <div inert={!open} className="flex w-full justify-center">
      {children}
    </div>
  );
}

/**
 * Returns the props of the popup in a `PopupPlace`. While the popup is closed,
 * it's a pale picture of where it opens.
 */
export function getPopupProps(open: boolean) {
  return {
    alwaysVisible: true,
    portal: false,
    ...floatingFrame.jsx({
      $shadow: open ? "xl" : "none",
      className: cx(
        "grid w-full max-w-80 gap-4 transition-opacity motion-reduce:transition-none",
        !open && "opacity-40",
      ),
    }),
  };
}

/**
 * Whether an event outside a popup closes it. The switches of its drawing
 * don't, so a person can use them while it's open. A click anywhere else does,
 * as on any page.
 */
export function shouldHide(
  event: Event | SyntheticEvent,
  switchesRef: RefObject<HTMLElement | null>,
) {
  // The type of the event doesn't say that its target is a node of the page.
  return !switchesRef.current?.contains(event.target as Node);
}

/** The props that put a popover in the flow of the stage, and not over it. */
export const inlinePopoverProps = {
  updatePosition: () => {},
  wrapperProps: {
    className: "flex w-full justify-center",
    style: { position: "static", width: "100%" },
  },
} satisfies PopoverOptions;

export interface HeardLinesProps {
  /** What a screen reader reads, from the outer element to the inner one. */
  heard?: Heard[];
  /** The longest lines of each state, which keep room for them. */
  longest: Heard[][];
}

/**
 * What a screen reader reads for the focus, in a `HeardBar`. The number of
 * lines changes with the focus, so they keep room as one.
 */
export function HeardLines({ heard, longest }: HeardLinesProps) {
  const renderLines = (lines: Heard[]) =>
    lines.map((line, index) => (
      <HeardText key={index} heard={line} quiet={index < lines.length - 1} />
    ));
  const className = "flex min-w-0 flex-wrap content-start gap-x-5";
  return (
    <div className="grid min-w-0 *:[grid-area:1/1]">
      {longest.map((lines, index) => (
        <div key={index} aria-hidden className={cx(className, "invisible")}>
          {renderLines(lines)}
        </div>
      ))}
      <div className={className}>{heard && renderLines(heard)}</div>
    </div>
  );
}
