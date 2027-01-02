/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { cx } from "clava";
import { useId } from "react";
import type { ReactNode } from "react";

/** `guide` shows where things are, and `space` shows a distance. */
export type Tone = "guide" | "space" | "quiet";

const strokes: Record<Tone, string> = {
  guide: "stroke-brand",
  space: "stroke-secondary",
  quiet: "stroke-current opacity-35",
};

// The secondary color is too light for text, so its ink is darker on a light
// page, and lighter on a dark one.
const inks: Record<Tone, string> = {
  guide:
    "ak-light:text-[oklch(from_var(--color-brand)_0.5_c_h)] ak-dark:text-[oklch(from_var(--color-brand)_0.8_c_h)]",
  space:
    "ak-light:text-[oklch(from_var(--color-secondary)_0.52_c_h)] ak-dark:text-[oklch(from_var(--color-secondary)_0.78_c_h)]",
  quiet: "ak-ink-70",
};

const fills: Record<Tone, string> = {
  guide: "fill-brand",
  space: "fill-secondary",
  quiet: "fill-current opacity-35",
};

/** The color of a mark that is an HTML element. */
export const backgrounds: Record<Tone, string> = {
  guide: "bg-brand",
  space: "bg-secondary",
  quiet: "bg-current opacity-50",
};

/** The color of the line around an HTML element. */
export const borders: Record<Tone, string> = {
  guide: "border-brand",
  space: "border-secondary",
  quiet: "border-current opacity-50",
};

export interface InkProps {
  tone: Tone;
  children?: ReactNode;
}

/** Text in the color of its mark, such as a value in a sentence. */
export function Ink({ tone, children }: InkProps) {
  return <span className={inks[tone]}>{children}</span>;
}

/** Snaps a line of one pixel to the pixels of the screen. */
export function snap(value: number) {
  return Math.round(value - 0.5) + 0.5;
}

/** The layer that holds the lines of a drawing, over its stage. */
export function Lines({ children }: { children?: ReactNode }) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-hidden"
    >
      {children}
    </svg>
  );
}

export interface GuideProps {
  /** The position of a vertical guide. */
  x?: number;
  /** The position of a horizontal guide. */
  y?: number;
  tone?: Tone;
  dashed?: boolean;
  from?: number;
  /** Where the line ends, which is the end of the stage by default. */
  to?: number | string;
}

/** A line across the stage, as one that a design tool pulls from its ruler. */
export function Guide({
  x,
  y,
  tone = "guide",
  dashed,
  from = 0,
  to = "100%",
}: GuideProps) {
  const position =
    x != null
      ? { x1: snap(x), x2: snap(x), y1: from, y2: to }
      : { y1: snap(y ?? 0), y2: snap(y ?? 0), x1: from, x2: to };
  return (
    <line
      {...position}
      strokeDasharray={dashed ? "3 3" : undefined}
      className={strokes[tone]}
    />
  );
}

export interface OutlineProps {
  box: { left: number; top: number; width: number; height: number };
  tone?: Tone;
  dashed?: boolean;
  radius?: number;
}

/** The outline of a box, such as one that the page can't show. */
export function Outline({ box, tone = "guide", dashed, radius }: OutlineProps) {
  if (box.width <= 0) return null;
  if (box.height <= 0) return null;
  return (
    <rect
      x={snap(box.left)}
      y={snap(box.top)}
      width={Math.max(0, Math.round(box.width) - 1)}
      height={Math.max(0, Math.round(box.height) - 1)}
      rx={radius}
      fill="none"
      strokeDasharray={dashed ? "3 3" : undefined}
      className={strokes[tone]}
    />
  );
}

/** Thin diagonal lines over an empty area, such as a padding or a gap. */
export function Hatch({ box, tone = "space" }: OutlineProps) {
  const id = useId();
  if (box.width <= 0) return null;
  if (box.height <= 0) return null;
  return (
    <>
      <pattern
        id={id}
        width={6}
        height={6}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line y2={6} strokeWidth={1} className={strokes[tone]} />
      </pattern>
      <rect
        x={box.left}
        y={box.top}
        width={box.width}
        height={box.height}
        className={fills[tone]}
        fillOpacity={0.05}
      />
      <rect
        x={box.left}
        y={box.top}
        width={box.width}
        height={box.height}
        fill={`url(#${id})`}
        opacity={0.4}
      />
    </>
  );
}

/** The place of a part that something clips, such as the end of a row. */
export function Hidden({ box }: Pick<OutlineProps, "box">) {
  return (
    <>
      <Hatch box={box} tone="quiet" />
      <Outline box={box} tone="quiet" dashed />
    </>
  );
}

export interface SectionCutProps {
  /** The line at the top of the cut, from its start to its end. */
  points: { x: number; y: number }[];
  /** The place of the bottom of the cut. */
  base: number;
}

/** A cut through surfaces, with thin lines in what the cut goes through. */
export function SectionCut({ points, base }: SectionCutProps) {
  const id = useId();
  const [first] = points;
  const last = points.at(-1);
  if (!first || !last) return null;
  const line = points.map(({ x, y }) => `${x} ${snap(y)}`).join("L");
  return (
    <>
      <pattern
        id={id}
        width={6}
        height={6}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line y2={6} strokeWidth={1} className={strokes.quiet} />
      </pattern>
      <path
        d={`M${line}L${last.x} ${base}L${first.x} ${base}Z`}
        fill={`url(#${id})`}
        opacity={0.5}
      />
      <path d={`M${line}`} fill="none" className={strokes.guide} />
    </>
  );
}

export interface SpanProps {
  from: number;
  to: number;
  /** The place of the line on the other axis. */
  at: number;
  vertical?: boolean;
  tone?: Tone;
}

/** A dimension line with a tick at each end. */
export function Span({ from, to, at, vertical, tone = "space" }: SpanProps) {
  const start = snap(Math.min(from, to));
  const end = snap(Math.max(from, to));
  const middle = snap(at);
  const tick = 3.5;
  const path = vertical
    ? `M${middle} ${start}V${end}M${middle - tick} ${start}h${tick * 2}M${middle - tick} ${end}h${tick * 2}`
    : `M${start} ${middle}H${end}M${start} ${middle - tick}v${tick * 2}M${end} ${middle - tick}v${tick * 2}`;
  return <path d={path} fill="none" className={strokes[tone]} />;
}

interface Point {
  x: number;
  y: number;
}

export interface ArrowProps {
  /** The corners of the line, from where it starts to where it points. */
  points: Point[];
  tone?: Tone;
}

/** Returns the point this far from one point on the way to another one. */
function getPointToward(from: Point, to: Point, distance: number) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const part = Math.min(distance, length / 2) / length;
  return {
    x: from.x + (to.x - from.x) * part,
    y: from.y + (to.y - from.y) * part,
  };
}

/** A line with round corners that points to where something goes. */
export function Arrow({ points, tone = "space" }: ArrowProps) {
  const corners = points.map(({ x, y }) => ({ x: snap(x), y: snap(y) }));
  const [start] = corners;
  const end = corners.at(-1);
  const beforeEnd = corners.at(-2);
  if (!start || !end || !beforeEnd) return null;
  const radius = 6;
  let path = `M${start.x} ${start.y}`;
  corners.forEach((corner, index) => {
    const previous = corners[index - 1];
    const next = corners[index + 1];
    if (!previous || !next) return;
    const from = getPointToward(corner, previous, radius);
    const to = getPointToward(corner, next, radius);
    path += `L${from.x} ${from.y}Q${corner.x} ${corner.y} ${to.x} ${to.y}`;
  });
  path += `L${end.x} ${end.y}`;
  // The two short lines of the head, each at an angle to the last line.
  const angle = Math.atan2(beforeEnd.y - end.y, beforeEnd.x - end.x);
  for (const turn of [-0.6, 0.6]) {
    const x = end.x + 6 * Math.cos(angle + turn);
    const y = end.y + 6 * Math.sin(angle + turn);
    path += `M${x} ${y}L${end.x} ${end.y}`;
  }
  return <path d={path} fill="none" className={strokes[tone]} />;
}

export interface CornerProps {
  /** The box whose top left corner the mark explains. */
  box: { left: number; top: number };
  /** The radius of the corner on the stage. */
  radius: number;
  /** The way from the center to the corner that shows the radius. */
  side: "left" | "top";
  /** Whether to draw the rest of the circle that the corner is a part of. */
  circle?: boolean;
  tone?: Tone;
}

/** The curve of a rounded corner, with its center and its radius. */
export function Corner({
  box,
  radius,
  side,
  circle,
  tone = "guide",
}: CornerProps) {
  const x = box.left + radius;
  const y = box.top + radius;
  return (
    <g fill="none" className={strokes[tone]}>
      {radius >= 1 && (
        <>
          {circle && <circle cx={x} cy={y} r={radius} strokeDasharray="3 3" />}
          <path
            d={`M${box.left} ${y}A${radius} ${radius} 0 0 1 ${x} ${box.top}`}
            strokeWidth={2}
          />
          <path d={`M${x} ${y}${side === "left" ? "h" : "v"}${-radius}`} />
        </>
      )}
      <circle cx={x} cy={y} r={3} stroke="none" className={fills[tone]} />
    </g>
  );
}

export interface TagProps {
  x: number;
  y: number;
  tone?: Tone;
  /** The side of the tag that the point is on. */
  anchor?: "center" | "start" | "end";
  /**
   * Whether it covers what is under it with the color of the stage. Without it,
   * the tag can be beside its line on another surface, such as in a panel.
   */
  surface?: boolean;
  children?: ReactNode;
}

/**
 * A value or a name beside its line. It covers the lines under it. One that
 * starts or ends at its point moves back as far as it would go over the edge of
 * the stage, such as on a phone.
 */
export function Tag({
  x,
  y,
  tone = "space",
  anchor = "center",
  surface = true,
  children,
}: TagProps) {
  // A percentage is of the width of the tag, and `cqw` of the stage.
  const shifts = {
    center: "-50%",
    start: `min(0px, 100cqw - ${x}px - 100%)`,
    end: `max(-100%, ${-x}px)`,
  };
  return (
    <span
      data-mark="text"
      // The height is in pixels, like the places of names on top of each other.
      className={cx(
        "absolute w-max rounded-xs px-1 font-mono text-[0.6875rem] leading-[16px] font-medium tabular-nums",
        surface && "bg-(--ak-layer)",
      )}
      style={{ left: x, top: y, translate: `${shifts[anchor]} -50%` }}
    >
      <Ink tone={tone}>{children}</Ink>
    </span>
  );
}
