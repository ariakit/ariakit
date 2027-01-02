/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { cx } from "clava";
import type {
  ComponentProps,
  CSSProperties,
  ElementType,
  MouseEvent,
  ReactNode,
} from "react";
import { useId, useRef, useState } from "react";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { Drawing, DrawingBox, useDrawing } from "./drawing.react.tsx";
import { Hatch, Ink, Lines, Outline, snap, Span, Tag } from "./marks.react.tsx";
import type { Box } from "./measure.ts";
import { getBox, useMeasure } from "./measure.ts";
import { Stage } from "./stage.react.tsx";

type Area = Pick<Box, "left" | "top" | "width" | "height">;

interface PartBox extends Box {
  /** The radius of each corner, from the top left one clockwise. */
  radii?: number[];
  /** The width of the border, which isn't a part of the padding. */
  border?: number;
  /** Whether the part is as wide as its `max-width` lets it be. */
  isMaxWidth?: boolean;
}

/** The boxes of the parts that the stage shows, by their names. */
export type PartBoxes = Record<string, PartBox | undefined>;

/** What a prop does to the place or the size of a part. */
export interface PropMark {
  /** `space` is an empty area, and `size` a length along a part. */
  kind: "space" | "size";
  /** The side of the area that has the value. */
  axis: "x" | "y";
  /** The first area shows the value. */
  areas: Area[];
  /** The part that has the areas inside, whose round corners cut them. */
  inside?: PartBox;
}

export interface AnatomyProp<Name extends PropertyKey = string> {
  name: Name;
  text: string;
  /** Finds what the prop sets on the stage, which then shows its value. */
  mark?: (boxes: PartBoxes) => PropMark | null;
}

/** The side of the component that has the name of a part. */
type Side = "start" | "end" | "top";

interface PartBase<Name, PropName extends PropertyKey, PartName = string> {
  /** The name of the component, which its element has in `data-part`. */
  name: Name;
  /** Parts in one row need the top, where their lines don't cross. */
  side: Side;
  /** Where the line ends on that side of the part, from 0 to 1. */
  at?: number;
  /** What the part is for. */
  text: string;
  /** The props that people use the most. */
  props?: AnatomyProp<PropName>[];
  /**
   * Whether the part renders no element. The stage then shows the area of the
   * parts that it's around, which are all of them without a list.
   */
  provider?: boolean | PartName[];
  /**
   * Whether the part renders only text, without an element of its own. The
   * picture then needs an element around it.
   */
  textOnly?: boolean;
  /**
   * Finds the element of the part around the one with its name, for a part that
   * gives its props to an element inside it.
   */
  closest?: string;
  /**
   * Leaves out the padding below a part, which is the space to the next one.
   */
  content?: boolean;
}

/** A part of a module, such as `@ariakit/react`, with only names it has. */
export type AnatomyPart<Module = Record<string, never>> = {
  [Name in keyof Module & string]: Module[Name] extends ElementType
    ? // A provider works without props, so their type can be undefined.
      PartBase<
        Name,
        keyof NonNullable<ComponentProps<Module[Name]>>,
        keyof Module & string
      >
    : never;
}[keyof Module & string];

type Part = PartBase<string, PropertyKey>;

interface MeasuredPart extends PartBox {
  /** Whether it's the box of an element around the part, which doesn't show. */
  isAround?: boolean;
  /** Whether it has no edge, so its line ends before the first letter. */
  bare?: boolean;
}

type MeasuredParts = Record<string, MeasuredPart | undefined>;

// The space between the component and the names around it, for the lines. The
// lines at the sides get shorter when the names have less room.
const LEAD = 72;
const TOP_LEAD = 44;
/** The space for the lines to the numbers, in the default font. */
const NUMBER_LEAD = 26;
/** The least space from the edge to the middle of a number. */
const NUMBER_EDGE = 12;
/** The height of a name, with the space around it, in the default font. */
const LABEL_HEIGHT = 28;
/** The space between a name and the edge of the stage. */
const EDGE_SPACE = 6;
/** The width of a letter on the stage, in the default font. */
const LETTER = 7.25;
/** The least space for a line, and the space around its name. */
const NAME_SPACE = 34;
/** The width of a stage that has names, which are `38rem` in its classes. */
const WIDE_STAGE = 608;
/** The space around the parts of a provider, which ends before the names. */
const PROVIDER_SPACE = 28;
/** The same for a provider of only some parts, which has others next to it. */
const INNER_PROVIDER_SPACE = 8;

const sides: Side[] = ["top", "start", "end"];

/** Moves a name from the end of its line to the place beside it. */
const labelShifts: Record<Side, string> = {
  start: "-100% -50%",
  end: "0 -50%",
  top: "-50% -100%",
};

/** Returns the element with the box of a part, which can be its only child. */
function getBoxElement(element: Element) {
  if (getComputedStyle(element).display !== "contents") return element;
  return element.firstElementChild ?? element;
}

/** Returns the element, or the closest one around it that shows. */
function getShownElement(element: Element) {
  let shown: Element | null = element;
  while (shown && !shown.getClientRects().length) {
    shown = shown.parentElement;
  }
  return shown;
}

/** How much larger the text is than in the default font of a browser. */
function getFontScale() {
  const { fontSize } = getComputedStyle(document.documentElement);
  return Number.parseFloat(fontSize) / 16;
}

/** Returns the width of each name, by the names of the parts. */
function getNameWidths(list: HTMLElement) {
  const names = list.querySelectorAll<HTMLElement>("[data-name]");
  return Object.fromEntries(
    Array.from(names, (name) => [name.dataset.name, name.offsetWidth]),
  );
}

function getElementText(element: Element) {
  const role = element.getAttribute("role");
  const tag = element.localName;
  return role ? `<${tag} role="${role}">` : `<${tag}>`;
}

/** Whether an element has no edge that people can see, such as plain text. */
function isBare(element: Element) {
  const style = getComputedStyle(element);
  if (Number.parseFloat(style.paddingLeft)) return false;
  if (Number.parseFloat(style.borderLeftWidth)) return false;
  // A color without an alpha of 0, in any format that a browser returns.
  if (!/^transparent$|[,/] ?0\)$/.test(style.backgroundColor)) return false;
  return true;
}

/**
 * Whether the middle of a part is out of view in a row or a list that scrolls,
 * which happens to the last parts on a phone.
 */
function isClipped(element: Element, stage: Element) {
  const rect = element.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  let parent = element.parentElement;
  while (parent && parent !== stage) {
    if (getComputedStyle(parent).overflowX !== "visible") {
      const room = parent.getBoundingClientRect();
      if (x < room.left || x > room.right) return true;
      if (y < room.top || y > room.bottom) return true;
    }
    parent = parent.parentElement;
  }
  return false;
}

function getRadii(element: Element) {
  const style = getComputedStyle(element);
  return [
    style.borderTopLeftRadius,
    style.borderTopRightRadius,
    style.borderBottomRightRadius,
    style.borderBottomLeftRadius,
  ].map((radius) => Number.parseFloat(radius) || 0);
}

/** The path along the edge of a part, with its round corners. */
function getEdgePath({ left, top, width, height, radii }: PartBox) {
  const x = snap(left);
  const y = snap(top);
  const right = x + Math.round(width) - 1;
  const bottom = y + Math.round(height) - 1;
  const limit = Math.min(width, height) / 2;
  const [a = 0, b = 0, c = 0, d = 0] = (radii ?? []).map((radius) =>
    Math.min(radius, limit),
  );
  return [
    `M${x + a} ${y}H${right - b}A${b} ${b} 0 0 1 ${right} ${y + b}`,
    `V${bottom - c}A${c} ${c} 0 0 1 ${right - c} ${bottom}`,
    `H${x + d}A${d} ${d} 0 0 1 ${x} ${bottom - d}`,
    `V${y + a}A${a} ${a} 0 0 1 ${x + a} ${y}Z`,
  ].join("");
}

/** Returns the area around all boxes, with some space. */
function getSurroundingBox(boxes: Box[], space: number): Box {
  const left = Math.min(...boxes.map((box) => box.left)) - space;
  const top = Math.min(...boxes.map((box) => box.top)) - space;
  const right = Math.max(...boxes.map((box) => box.right)) + space;
  const bottom = Math.max(...boxes.map((box) => box.bottom)) + space;
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

/** The space between two parts, one above the other. */
export function getSpaceBelow(first?: Box, second?: Box): PropMark | null {
  if (!first || !second) return null;
  const area = {
    left: second.left,
    top: first.bottom,
    width: second.width,
    height: second.top - first.bottom,
  };
  return { kind: "space", axis: "y", areas: [area] };
}

/** The space between two parts side by side. */
export function getSpaceBeside(first?: Box, second?: Box): PropMark | null {
  if (!first || !second) return null;
  const top = Math.min(first.top, second.top);
  const area = {
    left: first.right,
    top,
    width: second.left - first.right,
    height: Math.max(first.bottom, second.bottom) - top,
  };
  return { kind: "space", axis: "x", areas: [area] };
}

/** The padding of a part, as far as its content starts from its border. */
export function getPadding(part?: PartBox, content?: Box): PropMark | null {
  if (!part || !content) return null;
  const { border = 0 } = part;
  const left = part.left + border;
  const top = part.top + border;
  const right = part.right - border;
  const bottom = part.bottom - border;
  const width = right - left;
  const space = content.left - left;
  const inner = bottom - top - space * 2;
  return {
    kind: "space",
    axis: "y",
    inside: part,
    areas: [
      { left, top: bottom - space, width, height: space },
      { left, top, width, height: space },
      { left, top: top + space, width: space, height: inner },
      { left: right - space, top: top + space, width: space, height: inner },
    ],
  };
}

/** The width or the height of a part. */
export function getSize(part: Box | undefined, axis: "x" | "y") {
  if (!part) return null;
  return { kind: "size", axis, areas: [part] } satisfies PropMark;
}

/** Finds what a prop sets, from the parts that show. */
function getMark(prop: AnatomyProp<PropertyKey>, boxes: MeasuredParts = {}) {
  const shown = Object.entries(boxes).filter(([, box]) => !box?.isAround);
  return prop.mark?.(Object.fromEntries(shown));
}

interface PlacedLabel {
  name: string;
  /** The place of its middle, along the side that it's on. */
  place: number;
  /** The room that it takes along the side. */
  size: number;
  /** Where the line goes from the name to its part. */
  target: { x: number; y: number };
}

/**
 * Keeps the names of one side apart, and as close to their parts as possible.
 * Names that would cover each other stay together around their middle.
 */
function spreadLabels(labels: PlacedLabel[], length: number) {
  const sorted = labels.toSorted((a, b) => a.place - b.place);
  const groups: { start: number; size: number; labels: PlacedLabel[] }[] = [];
  for (const label of sorted) {
    let { size } = label;
    let start = label.place - size / 2;
    let members = [label];
    const fit = () => Math.max(0, Math.min(start, length - size));
    start = fit();
    let previous = groups.at(-1);
    while (previous && previous.start + previous.size > start) {
      groups.pop();
      // The place where the names of both groups move the least.
      const total = previous.labels.length + members.length;
      start =
        (previous.start * previous.labels.length +
          (start - previous.size) * members.length) /
        total;
      size += previous.size;
      members = [...previous.labels, ...members];
      start = fit();
      previous = groups.at(-1);
    }
    groups.push({ start, size, labels: members });
  }
  for (const group of groups) {
    let { start } = group;
    for (const label of group.labels) {
      label.place = start + label.size / 2;
      start += label.size;
    }
  }
  return sorted;
}

interface LeaderProps {
  side: Side;
  /** Where the line starts, and how far the component is from there. */
  from: number;
  lead: number;
  label: PlacedLabel;
  selected: boolean;
}

/** The line from a name to its part, with a dot on the edge of the part. */
function Leader({ side, from, lead, label, selected }: LeaderProps) {
  const isTop = side === "top";
  const direction = side === "end" ? -1 : 1;
  const { target } = label;
  const to = isTop ? target.y : target.x;
  const end = snap(isTop ? target.x : target.y);
  // A name that moved only a little doesn't need a bend in its line.
  const isStraight = Math.abs(label.place - end) <= 4;
  const start = isStraight ? end : snap(label.place);
  // `along` goes from the name to the part, and `across` along the side.
  const getPoint = (along: number, across: number) =>
    isTop ? `${across} ${along}` : `${along} ${across}`;
  // The line leaves the name straight, and turns before it gets to the parts.
  const turn = from + direction * 6;
  const slope = Math.min(
    Math.max(8, Math.abs(end - start)),
    lead - 18,
    Math.abs(to - turn) - 1,
  );
  const points = [
    getPoint(from, start),
    ...(isStraight
      ? []
      : [getPoint(turn, start), getPoint(turn + direction * slope, end)]),
    getPoint(to, end),
  ];
  return (
    <g className={selected ? "stroke-brand" : "stroke-current opacity-35"}>
      <path d={`M${points.join("L")}`} fill="none" />
      <circle
        cx={isTop ? end : to}
        cy={isTop ? to : end}
        r={2.5}
        stroke="none"
        className={selected ? "fill-brand" : "fill-current"}
      />
    </g>
  );
}

interface PropLinesProps {
  mark: PropMark;
}

interface PropTagProps extends PropLinesProps {
  name: string;
  /** Whether the name of a part is at this point of the stage. */
  hasName: (x: number, y: number) => boolean;
}

function getMarkValue({ areas, axis }: PropMark) {
  const [area] = areas;
  return Math.round((axis === "x" ? area?.width : area?.height) ?? 0);
}

/** The lines of a prop on the stage. */
function PropLines({ mark }: PropLinesProps) {
  const id = useId();
  const { inside } = mark;
  if (mark.kind === "space") {
    return (
      <>
        {inside && (
          <clipPath id={id}>
            <path d={getEdgePath(inside)} />
          </clipPath>
        )}
        <g clipPath={inside && `url(#${id})`}>
          {mark.areas.map((area, index) => (
            <Hatch key={index} box={area} />
          ))}
        </g>
      </>
    );
  }
  const [area] = mark.areas;
  if (!area) return null;
  if (mark.axis === "x") {
    const { left, width, top, height } = area;
    return <Span from={left} to={left + width} at={top + height + 14} />;
  }
  const { top, height, left, width } = area;
  return <Span vertical from={top} to={top + height} at={left + width + 14} />;
}

/** The value of a prop after its name, beside the lines of the prop. */
function PropTag({ name, mark, hasName }: PropTagProps) {
  const [area] = mark.areas;
  if (!area) return null;
  const middle = {
    x: area.left + area.width / 2,
    y: area.top + area.height / 2,
  };
  const text = `${name} ${getMarkValue(mark)}px`;
  if (mark.kind === "size" && mark.axis === "x") {
    // The tag is beside a line that is too short for it.
    if (area.width < text.length * LETTER + 32) {
      return (
        <Tag
          x={area.left + area.width + 6}
          y={area.top + area.height + 14}
          anchor="start"
        >
          {text}
        </Tag>
      );
    }
    return (
      <Tag x={middle.x} y={area.top + area.height + 14}>
        {text}
      </Tag>
    );
  }
  if (mark.axis === "x") {
    return (
      <Tag x={middle.x} y={area.top - 12}>
        {text}
      </Tag>
    );
  }
  const right = area.left + area.width;
  const start = right + (mark.kind === "size" ? 20 : 4);
  if (hasName(start + text.length * LETTER, middle.y)) {
    return (
      <Tag x={right - 4} y={middle.y} anchor="end">
        {text}
      </Tag>
    );
  }
  return (
    <Tag x={start} y={middle.y} anchor="start">
      {text}
    </Tag>
  );
}

export interface AnatomyProps<Module> {
  /** What the drawing shows, such as `The parts of a combobox`. */
  label: string;
  /** The parts in the order that people read them, from the outside in. */
  parts: AnatomyPart<Module>[];
  /** The part that the drawing shows first. */
  defaultPart: NoInfer<AnatomyPart<Module>["name"]>;
  /**
   * The width of the component in the default font, when the stage has room for
   * it.
   */
  width: number;
  /** Keeps room for a popup, which has no height in the page. */
  height?: CSSProperties["height"];
  /**
   * The component, with the name of each part in its `data-part`. Its parts are
   * at most as wide as the container around it, which is smaller on a phone.
   */
  children: ReactNode;
}

/**
 * A component with the names of its parts beside it. One part is selected: the
 * stage marks it and what its props set, and the box below tells what it's for.
 * The component is a picture, so nobody can use it, and a click on one of its
 * parts selects that part.
 */
export function Anatomy<Module>({
  label,
  parts: moduleParts,
  ...props
}: AnatomyProps<Module>) {
  // The types of the module only check the names.
  const parts: Part[] = moduleParts;
  return (
    <Drawing label={label}>
      <AnatomyContent {...props} label={label} parts={parts} />
    </Drawing>
  );
}

interface AnatomyContentProps extends Omit<
  AnatomyProps<never>,
  "parts" | "defaultPart"
> {
  parts: Part[];
  defaultPart: string;
}

function AnatomyContent({
  label,
  parts,
  defaultPart,
  width,
  height,
  children,
}: AnatomyContentProps) {
  const id = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { seen } = useDrawing();
  const [hovered, setHovered] = useState<string | null>(null);
  const getTabId = (name: string) => `${id}-${name}`;
  const tab = ak.useTabStore({
    defaultSelectedId: getTabId(defaultPart),
    // The names are in rows and columns around the component.
    orientation: "both",
  });
  const selectedId = ak.useStoreState(tab, "selectedId");
  const selected = parts.find((part) => getTabId(part.name) === selectedId);

  const hasTop = parts.some((part) => part.side === "top");
  const nameLength = Math.max(...parts.map((part) => part.name.length));
  const longestName = Math.max(
    ...parts.map((part) => (part.side === "top" ? 0 : part.name.length)),
  );
  const isLarge = width + 2 * (longestName * LETTER + NAME_SPACE) > WIDE_STAGE;

  const drawing = useMeasure(stageRef, (stage) => {
    const list = listRef.current;
    if (!list) return null;
    const boxes: MeasuredParts = {};
    const elements: Record<string, string | undefined> = {};
    for (const { name, provider, closest = "*", content, textOnly } of parts) {
      if (provider) continue;
      const part = stage
        .querySelector(`[data-part="${name}"]`)
        ?.closest(closest);
      // A popup opens after the other parts render.
      if (!part || part.closest("[hidden]")) return null;
      const boxElement = getBoxElement(part);
      // In forced colors, the browser draws some parts by itself, such as the
      // track of a slider. Their names go to the element around them.
      const element = getShownElement(boxElement);
      if (!element || !stage.contains(element)) return null;
      elements[name] = textOnly ? "No element" : getElementText(part);
      if (isClipped(element, stage)) continue;
      const box = getBox(element, stage);
      const { borderLeftWidth, maxWidth, paddingBottom } =
        getComputedStyle(element);
      if (content) {
        box.bottom -= Number.parseFloat(paddingBottom);
        box.height = box.bottom - box.top;
      }
      boxes[name] = {
        ...box,
        radii: getRadii(element),
        border: Number.parseFloat(borderLeftWidth),
        isMaxWidth: Math.abs(box.width - Number.parseFloat(maxWidth)) < 1,
        bare: isBare(element),
        isAround: element !== boxElement,
      };
    }
    const all = Object.values(boxes).filter((box) => box != null);
    if (!all.length) return null;
    const { left, right, top } = getSurroundingBox(all, 0);
    const { clientHeight: height, clientWidth } = stage;
    // CSS takes the names out of the page when they fit beside the component.
    const isWide = getComputedStyle(list).position === "absolute";
    const fontScale = getFontScale();
    const widths = getNameWidths(list);
    const longest = Math.max(
      ...parts.map((part) =>
        part.side === "top" ? 0 : (widths[part.name] ?? 0),
      ),
    );
    const room = Math.min(left, clientWidth - right) - longest;
    const lead = isWide
      ? Math.min(LEAD, room - EDGE_SPACE)
      : NUMBER_LEAD * fontScale;
    const space = Math.max(6, Math.min(PROVIDER_SPACE, lead - 16));
    for (const { name, provider } of parts) {
      if (!provider) continue;
      if (Array.isArray(provider)) {
        const inner = provider.map((part) => boxes[part]);
        boxes[name] = getSurroundingBox(
          inner.filter((box) => box != null),
          INNER_PROVIDER_SPACE,
        );
      } else {
        boxes[name] = getSurroundingBox(all, space);
      }
      elements[name] = "No element";
    }
    const leads: Record<Side, number> = {
      start: lead,
      end: lead,
      top: isWide ? TOP_LEAD : lead,
    };
    // With a large font on a phone, the component is wider than its place, and
    // the numbers stop at the edge.
    const edge = isWide ? 0 : NUMBER_EDGE * fontScale;
    /** Where the names of each side start. */
    const axis: Record<Side, number> = {
      start: Math.max(left - leads.start, edge),
      end: Math.min(right + leads.end, clientWidth - edge),
      top: top - leads.top,
    };
    return {
      boxes,
      elements,
      widths,
      leads,
      axis,
      width: clientWidth,
      height,
      isWide,
      fontScale,
    };
  });

  /** Finds the smallest part at the pointer. */
  const getPartAt = (event: MouseEvent) => {
    const stage = stageRef.current;
    if (!stage || !drawing) return null;
    const origin = stage.getBoundingClientRect();
    const x = event.clientX - origin.left;
    const y = event.clientY - origin.top;
    let found: { name: string; size: number } | null = null;
    for (const [name, box] of Object.entries(drawing.boxes)) {
      if (!box) continue;
      if (x < box.left || x > box.right) continue;
      if (y < box.top || y > box.bottom) continue;
      const size = box.width * box.height;
      if (found && found.size <= size) continue;
      found = { name, size };
    }
    return found?.name ?? null;
  };

  const getLabels = (side: Side) => {
    if (!drawing) return [];
    const labelHeight = LABEL_HEIGHT * drawing.fontScale;
    const labels = parts.flatMap((part): PlacedLabel[] => {
      const box = drawing.boxes[part.name];
      if (!box || part.side !== side) return [];
      const at = part.at ?? 0.5;
      const space = box.bare ? 7 : 0;
      const { name } = part;
      if (side === "top") {
        const x = box.left + box.width * at;
        const width = drawing.widths[name] ?? 0;
        const size = drawing.isWide ? width + 2 * EDGE_SPACE : labelHeight;
        return [{ name, size, place: x, target: { x, y: box.top - space } }];
      }
      const y = box.top + box.height * at;
      const x = side === "start" ? box.left - space : box.right + space;
      return [{ name, size: labelHeight, place: y, target: { x, y } }];
    });
    return spreadLabels(
      labels,
      side === "top" ? drawing.width : drawing.height,
    );
  };
  const labels: Record<Side, PlacedLabel[]> = {
    start: getLabels("start"),
    end: getLabels("end"),
    top: getLabels("top"),
  };

  const hasName = (x: number, y: number) => {
    if (!drawing || x < drawing.axis.end) return false;
    // The size of a name has space around it, and a value needs less of it.
    return labels.end.some(
      ({ size, place }) => Math.abs(place - y) < 0.7 * size,
    );
  };

  const selectedBox = selected && drawing?.boxes[selected.name];
  const hoveredBox =
    hovered && hovered !== selected?.name ? drawing?.boxes[hovered] : null;
  const marks = (selected?.props ?? []).flatMap((prop) => {
    const mark = getMark(prop, drawing?.boxes);
    return mark ? [{ name: String(prop.name), mark }] : [];
  });
  const providers = parts.filter((part) => part.provider);

  const overlay = drawing && (
    <>
      <Lines>
        {providers.map(({ name }) => {
          const box = drawing.boxes[name];
          if (!box || name === selected?.name) return null;
          return <Outline key={name} box={box} tone="quiet" dashed />;
        })}
        {sides.map((side) =>
          labels[side].map((label) => (
            <Leader
              key={label.name}
              side={side}
              from={drawing.axis[side] + { start: 6, end: -6, top: 2 }[side]}
              lead={drawing.leads[side]}
              label={label}
              selected={label.name === selected?.name}
            />
          )),
        )}
        {hoveredBox && (
          <path
            d={getEdgePath(hoveredBox)}
            fill="none"
            className="stroke-current opacity-35"
          />
        )}
        {marks.map(({ name, mark }) => (
          <PropLines key={name} mark={mark} />
        ))}
        {selectedBox && (
          <path
            d={getEdgePath(selectedBox)}
            strokeDasharray={selected.provider ? "3 3" : undefined}
            className="fill-brand/8 stroke-brand"
          />
        )}
      </Lines>
      {/* The numbers leave no room for them on a narrow stage. */}
      {drawing.isWide &&
        marks.map(({ name, mark }) => (
          <PropTag key={name} name={name} mark={mark} hasName={hasName} />
        ))}
    </>
  );

  /** The place where a name or its number is beside its line. */
  const getLabelPlace = (side: Side, name: string): CSSProperties => {
    const label = labels[side].find((label) => label.name === name);
    if (!drawing || !label) return { visibility: "hidden" };
    if (side === "top") return { left: label.place, top: drawing.axis.top };
    return { left: drawing.axis[side], top: label.place };
  };

  return (
    // These elements around the container, and the one directly inside it, are
    // blocks. In Chrome, each grid with one column in their place made the
    // layout of two pages two to five times slower when the window got wider.
    //
    // The stage and the box below it share the line between them.
    <div className="space-y-px">
      <DrawingBox className="block!">
        {/* CSS sets the size of everything here, so the page doesn't move when
            the drawing hydrates. The padding makes the container narrower than
            the stage, so a drawing that needs more room has names later. */}
        <div className={cx("@container/anatomy", isLarge && "px-10")}>
          <div className={cx("relative", isLarge && "-mx-10")}>
            <Stage ref={stageRef} overlay={overlay}>
              <div
                // The names of the parts do the same for a keyboard.
                onPointerMove={(event) => setHovered(getPartAt(event))}
                onPointerLeave={() => setHovered(null)}
                onClick={(event) => {
                  const name = getPartAt(event);
                  if (name) tab.setSelectedId(getTabId(name));
                }}
                className={cx(
                  "flex justify-center py-8 @min-[38rem]/anatomy:py-12",
                  hasTop && "pt-15 @min-[38rem]/anatomy:pt-24",
                  hovered && "cursor-pointer",
                )}
              >
                <div
                  inert
                  aria-hidden
                  // A popup can read the width of the picture from it.
                  className="relative isolate flex-none @container"
                  style={{
                    width: `min(${width / 16}rem, 100% - 5rem)`,
                    height,
                  }}
                >
                  {children}
                </div>
              </div>
            </Stage>
            <ak.TabList
              ref={listRef}
              store={tab}
              aria-label={label}
              // Each column has room for the longest name and its number.
              style={{
                gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${nameLength}ch + 3rem), 1fr))`,
              }}
              className={cx(
                // A narrow stage has no room for the names beside the component.
                // Numbers take their place, and the names are below the stage.
                "grid border-t border-(--ak-edge) p-2 font-mono text-xs",
                "@min-[38rem]/anatomy:pointer-events-none @min-[38rem]/anatomy:absolute @min-[38rem]/anatomy:inset-0 @min-[38rem]/anatomy:block @min-[38rem]/anatomy:border-0 @min-[38rem]/anatomy:p-0",
                !seen && "@min-[38rem]/anatomy:opacity-0",
                // Until the drawing measures the names for this width, they have
                // no places.
                !drawing?.isWide && "@min-[38rem]/anatomy:invisible",
              )}
            >
              {parts.map((part, index) => (
                <ak.Tab
                  key={part.name}
                  id={getTabId(part.name)}
                  data-name={part.name}
                  onPointerEnter={() => setHovered(part.name)}
                  onPointerLeave={() => setHovered(null)}
                  style={
                    drawing?.isWide
                      ? {
                          ...getLabelPlace(part.side, part.name),
                          translate: labelShifts[part.side],
                        }
                      : undefined
                  }
                  className={cx(
                    "flex cursor-pointer items-center gap-2 rounded-sm p-1.5 text-start outline-brand focus-visible:outline-2",
                    "@min-[38rem]/anatomy:pointer-events-auto @min-[38rem]/anatomy:absolute @min-[38rem]/anatomy:p-1 @min-[38rem]/anatomy:whitespace-nowrap",
                    // The color of the selected name doesn't show there.
                    "forced-colors:aria-selected:underline",
                  )}
                >
                  <PartNumber
                    number={index + 1}
                    selected={part === selected}
                    className="@min-[38rem]/anatomy:hidden"
                  />
                  <span
                    className={cx(
                      // Only a very large font needs two lines.
                      "min-w-0 wrap-anywhere",
                      part !== selected && part.name !== hovered && "ak-ink-70",
                    )}
                  >
                    {part === selected ? (
                      <Ink tone="guide">{part.name}</Ink>
                    ) : (
                      part.name
                    )}
                  </span>
                </ak.Tab>
              ))}
            </ak.TabList>
            {drawing && !drawing.isWide && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 @min-[38rem]/anatomy:hidden"
              >
                {parts.map(({ name, side }, index) => (
                  <PartNumber
                    key={name}
                    number={index + 1}
                    selected={name === selected?.name}
                    className="absolute -translate-1/2"
                    style={getLabelPlace(side, name)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </DrawingBox>
      <CrosshairBox>
        {/*
         * All panels are in one cell, so the page below stays in its place.
         */}
        <div className="grid grid-cols-[minmax(0,1fr)] *:[grid-area:1/1]">
          {parts.map((part) => (
            <ak.TabPanel
              key={part.name}
              store={tab}
              tabId={getTabId(part.name)}
              alwaysVisible
              className={cx(
                "grid content-start gap-x-8 gap-y-4 p-4 text-sm -outline-offset-2 outline-brand focus-visible:outline-2 sm:grid-cols-2",
                part !== selected && "invisible",
              )}
            >
              <PartDetails
                part={part}
                element={drawing?.elements[part.name]}
                boxes={drawing?.boxes}
              />
            </ak.TabPanel>
          ))}
        </div>
      </CrosshairBox>
    </div>
  );
}

interface PartNumberProps {
  number: number;
  selected: boolean;
  className?: string;
  style?: CSSProperties;
}

function PartNumber({ number, selected, className, style }: PartNumberProps) {
  return (
    <span
      aria-hidden
      style={style}
      className={cx(
        "grid size-5 flex-none place-items-center rounded-full border font-mono text-[0.6875rem] leading-none tabular-nums",
        selected
          ? "border-brand bg-brand text-white"
          : "border-(--ak-edge) bg-(--ak-layer)",
        className,
      )}
    >
      {number}
    </span>
  );
}

interface PartDetailsProps {
  part: Part;
  element?: string;
  boxes?: MeasuredParts;
}

/** What a part is for, and the props that people use the most. */
function PartDetails({ part, element, boxes }: PartDetailsProps) {
  return (
    <>
      <div className="grid content-start gap-1">
        <div className="flex min-h-5 flex-wrap items-baseline gap-x-3 font-mono text-xs leading-5">
          <span className="text-sm font-medium">{part.name}</span>
          {/* The element shows later, so its space is always there. */}
          <span className="min-w-[24ch] ak-ink-60 whitespace-nowrap">
            {element ?? "\u00a0"}
          </span>
        </div>
        <p className="ak-ink-80 text-pretty">{part.text}</p>
      </div>
      {part.props && (
        <dl className="grid grid-cols-[max-content_minmax(0,1fr)] content-start gap-x-4 gap-y-1.5">
          {part.props.map((prop) => {
            const name = String(prop.name);
            const mark = getMark(prop, boxes);
            const value = mark ? `${getMarkValue(mark)}px` : "";
            return (
              <div key={name} className="col-span-full grid grid-cols-subgrid">
                <dt className="font-mono text-xs leading-5">
                  {name}
                  {/* The value shows later, so its space is always there. */}
                  {prop.mark && (
                    <span className="ms-2 inline-block min-w-[5ch]">
                      <Ink tone="space">{value || "\u00a0"}</Ink>
                    </span>
                  )}
                </dt>
                <dd className="ak-ink-80 text-pretty">{prop.text}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </>
  );
}
