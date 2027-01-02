/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { CompositeStore } from "@ariakit/react";
import { formatList } from "./format.ts";
import { readHeard } from "./heard.ts";
import { Arrow, Ink, Lines, Tag } from "./marks.react.tsx";
import type { TagProps } from "./marks.react.tsx";
import { getBox, getRem } from "./measure.ts";
import type { Box } from "./measure.ts";

/** The space between an arrow and the items at its ends. */
const SPACE = 4;

/** The space between the items and the closest lane. */
const LANE = 18;

/** The space between two lanes above a row, which has room for a label. */
const LANE_STEP = 26;

/** The space between the starts of two arrows on the same side of an item. */
const START_STEP = 6;

/** The way that the items go, which is also the way that the keys go. */
export type KeyOrientation = "horizontal" | "vertical";

/** The item that one or more keys go to. */
export interface KeyTarget {
  keys: string[];
  name: string;
}

interface KeyMove extends KeyTarget {
  box: Box;
}

/** Where the keys go from the active item, in pixels of the stage. */
export interface KeyMoves {
  orientation: KeyOrientation;
  /** The name of the active item. */
  name: string;
  active: Box;
  moves: KeyMove[];
  /** The font size of the page, which the labels grow with. */
  rem: number;
}

type KeyStore = Pick<
  CompositeStore,
  "getState" | "item" | "next" | "previous" | "up" | "down" | "first" | "last"
>;

function getTargets(store: KeyStore, orientation: KeyOrientation) {
  const ends = { Home: store.first(), End: store.last() };
  if (orientation === "vertical") {
    return { Up: store.up(), Down: store.down(), ...ends };
  }
  return { Left: store.previous(), Right: store.next(), ...ends };
}

export interface ReadKeyMovesParams {
  /** The store of the group, such as the one of a tab list or a menu. */
  store: KeyStore;
  stage: HTMLElement;
  orientation: KeyOrientation;
  /**
   * The element that the keys start from. Set it when it's not the active item
   * of the store, such as the input of a combobox. By default, it's the active
   * item.
   */
  active?: Element | null;
  /**
   * The ID of the item that each key goes to, by the name of the key. Set it
   * when some of the keys do something else, such as in a combobox, where Home
   * and End move the caret. By default, it has the two arrow keys of the
   * orientation, Home, and End, from the store.
   */
  targets?: Record<string, string | null | undefined>;
  /**
   * Returns the element that shows an item, where its arrows start and end,
   * such as the label around a radio. By default, it's the item itself.
   */
  getPart?: (item: Element) => Element | null;
}

/**
 * Reads where the keys go from the active item of a group. Keys that go to the
 * same item share a move. A key that stays on the active item has none, and
 * neither has one that leaves the items, such as from the first option to the
 * input of a combobox. Pass that one to `KeyCaption` in `others`. All the
 * targets have to be in view, because an arrow can't follow a scroll. Call it
 * in `useMeasure`, and pass the result to `KeyArrows` and `KeyCaption`.
 */
export function readKeyMoves({
  store,
  stage,
  orientation,
  active = store.item(store.getState().activeId)?.element,
  targets = getTargets(store, orientation),
  getPart = (item) => item,
}: ReadKeyMovesParams): KeyMoves | null {
  const activePart = active && getPart(active);
  if (!activePart) return null;
  const moves = new Map<Element, KeyMove>();
  for (const [key, id] of Object.entries(targets)) {
    const item = store.item(id)?.element;
    const part = item && getPart(item);
    if (!part) continue;
    if (part === activePart) continue;
    const move = moves.get(part);
    if (move) {
      move.keys.push(key);
      continue;
    }
    moves.set(part, {
      keys: [key],
      name: readHeard(item).name ?? "",
      box: getBox(part, stage),
    });
  }
  return {
    orientation,
    name: readHeard(active).name ?? "",
    active: getBox(activePart, stage),
    moves: Array.from(moves.values()),
    rem: getRem(stage),
  };
}

/** The middle of a box along the group. */
function getMiddle(box: Box, orientation: KeyOrientation) {
  if (orientation === "vertical") return (box.top + box.bottom) / 2;
  return (box.left + box.right) / 2;
}

/** The place of the side of a box that the arrows use. It grows outward. */
function getEdge(box: Box, orientation: KeyOrientation) {
  return orientation === "vertical" ? box.right : -box.top;
}

/** The width of a tag with this text, in the font of `Tag`. */
function getTagWidth(text: string, rem: number) {
  return (text.length * 0.6 * 0.6875 + 0.5) * rem;
}

interface KeyWay {
  label: string;
  tag: Pick<TagProps, "x" | "y" | "anchor">;
  points: { x: number; y: number }[];
}

/**
 * Returns the line and the label of each move. Each line leaves the active item
 * on the side of the group, follows a lane beside it, and comes back to its
 * target. On the way to a target further away, the lane is further out, and the
 * line starts closer to the middle of the active item. So no line crosses
 * another one, and each label stays on its own side of the active item.
 */
function getWays({ orientation, active, moves, rem }: KeyMoves): KeyWay[] {
  const isVertical = orientation === "vertical";
  const toPoint = (along: number, out: number) =>
    isVertical ? { x: out, y: along } : { x: along, y: -out };
  const middle = getMiddle(active, orientation);
  const edge = Math.max(
    ...[active, ...moves.map(({ box }) => box)].map((box) =>
      getEdge(box, orientation),
    ),
  );
  const sides = [-1, 1].map((sign) =>
    moves
      .map((move) => ({ ...move, end: getMiddle(move.box, orientation) }))
      .filter(({ end }) => (end < middle ? -1 : 1) === sign)
      .sort((a, b) => sign * (a.end - b.end)),
  );
  return sides.flatMap((side, sideIndex) => {
    const sign = sideIndex ? 1 : -1;
    // A single arrow leaves room for a second one, so it doesn't move when the
    // group gets another target.
    const starts = Math.max(side.length, 2);
    let lane = edge + LANE;
    return side.map(({ keys, box, end }, index) => {
      const label = keys.join(", ");
      const width = getTagWidth(label, rem);
      const start = middle + sign * START_STEP * (starts - index - 0.5);
      const out = lane;
      // Beside a column, the next lane has to go around the label of this one.
      lane += isVertical ? width + SPACE * 2 : LANE_STEP;
      const center = (start + end) / 2;
      const getTag = (): KeyWay["tag"] => {
        if (isVertical) return { x: out + SPACE, y: center, anchor: "start" };
        // Above narrow items, a label can be wider than its way. Then it starts
        // or ends at the active item, and it can move back from the edge of the
        // stage.
        if (Math.abs(center - middle) < width / 2) {
          return { x: middle, y: -out, anchor: sign < 0 ? "end" : "start" };
        }
        return { x: center, y: -out };
      };
      return {
        label,
        tag: getTag(),
        points: [
          toPoint(start, getEdge(active, orientation) + SPACE),
          toPoint(start, out),
          toPoint(end, out),
          toPoint(end, getEdge(box, orientation) + SPACE),
        ],
      };
    });
  });
}

/**
 * The arrows from the active item to where each key goes, with the names of the
 * keys. They are above a row, or beside the end of a column. Give the group
 * about 60px of room there in a row, and 130px in a column.
 */
export function KeyArrows(props: KeyMoves) {
  const ways = getWays(props);
  return (
    <>
      <Lines>
        {ways.map(({ label, points }) => (
          <Arrow key={label} points={points} />
        ))}
      </Lines>
      {ways.map(({ label, tag }) => (
        <Tag key={label} {...tag}>
          {label}
        </Tag>
      ))}
    </>
  );
}

export interface KeyCaptionProps extends Pick<KeyMoves, "name" | "moves"> {
  /** The keys that leave the group, such as Tab to "the panel". */
  others?: KeyTarget[];
}

/** Says where each key goes, such as "From Bread, Left goes to Fish." */
export function KeyCaption({ name, moves, others = [] }: KeyCaptionProps) {
  const ways = [...moves, ...others].map(({ keys, name }, index) => {
    const verb = keys.length > 1 ? "go to" : "goes to";
    return `${formatList(keys)} ${index ? "to" : verb} ${name}`;
  });
  return (
    <>
      From <Ink tone="guide">{name}</Ink>, {formatList(ways)}.
    </>
  );
}
