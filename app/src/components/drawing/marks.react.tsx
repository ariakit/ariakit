/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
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

/** Snaps a line of one pixel to the pixels of the screen. */
function snap(value: number) {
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

export interface TagProps {
  x: number;
  y: number;
  tone?: Tone;
  /** The side of the tag that the point is on. */
  anchor?: "center" | "start" | "end";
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
      className="absolute w-max rounded-xs bg-(--ak-layer) px-1 font-mono text-[0.6875rem] leading-4 font-medium tabular-nums"
      style={{ left: x, top: y, translate: `${shifts[anchor]} -50%` }}
    >
      <span className={inks[tone]}>{children}</span>
    </span>
  );
}
