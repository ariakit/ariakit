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
import { useRef } from "react";
import { useDrawing } from "./drawing.react.tsx";
import { useEntrance } from "./entrance.react.ts";
import { backgrounds, Ink } from "./marks.react.tsx";
import type { Tone } from "./marks.react.tsx";

export interface ScaleRow {
  /** What the row measures, such as the class of a surface. */
  name: string;
  /** The measured value, or `null` before the drawing measured it. */
  value: number | null;
  /**
   * Where the line of the row starts. By default, at the start of the scale.
   */
  from?: number | null;
  tone?: Tone;
}

export interface ScaleProps {
  label: string;
  min: number;
  max: number;
  /** Returns the place of a value on the scale, from 0 to 1. */
  position?: (value: number) => number;
  ticks: { value: number; label: string }[];
  /** A line through all rows, such as a limit. */
  guide?: { value: number | null; label: string };
  /** A part of the scale that no value can be in. */
  gap?: { from: number; to: number };
  rows: ScaleRow[];
  format?: (value: number) => string;
}

/** Measured values on one scale, a row for each value. */
export function Scale({
  label,
  min,
  max,
  position = (value) => (value - min) / (max - min),
  ticks,
  guide,
  gap,
  rows,
  format = (value) => String(Math.round(value)),
}: ScaleProps) {
  const ref = useRef<HTMLDivElement>(null);
  // The guide has its value before the rows, but they show together.
  const { seen } = useDrawing();
  const shown = seen && rows.some(({ value }) => value != null);
  const hidden = !shown && "opacity-0";
  useEntrance(ref, shown);
  const at = (value: number) =>
    `${100 * Math.min(1, Math.max(0, position(value)))}%`;
  return (
    // Each grid has a column that can get narrower than a long name, so that the
    // name gives way, and not the value.
    <div
      ref={ref}
      className="relative isolate grid grid-cols-[minmax(0,1fr)] gap-3 pt-9 text-xs"
    >
      <ul aria-label={label} className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {rows.map(({ name, value, from, tone = "space" }) => {
          const start = from ?? min;
          const [low = 0, high = 0] = [start, value ?? start].toSorted(
            (a, b) => a - b,
          );
          return (
            <li key={name} className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
              <span className="flex justify-between gap-3 font-mono leading-4">
                {/* The names and the values cover the line of the guide. */}
                <span className="z-1 truncate bg-(--ak-layer) pe-1">
                  {name}
                </span>
                <span className="z-1 bg-(--ak-layer) ps-1 font-medium tabular-nums">
                  {value != null && (
                    <span data-mark="text" className={cx(hidden)}>
                      <Ink tone={tone}>{format(value)}</Ink>
                    </span>
                  )}
                </span>
              </span>
              <span aria-hidden className="relative h-2">
                <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-(--ak-edge)" />
                {value != null && (
                  <>
                    <span
                      data-mark="bar"
                      className={cx(
                        "absolute top-1/2 h-0.5 -translate-y-1/2",
                        backgrounds[tone],
                        hidden,
                      )}
                      style={{
                        left: at(low),
                        width: `calc(${at(high)} - ${at(low)})`,
                        // The bar goes from its start to its value.
                        transformOrigin: value < start ? "right" : "left",
                      }}
                    />
                    <span
                      data-mark="text"
                      className={cx(
                        "absolute top-1/2 size-2 -translate-1/2 rounded-full",
                        backgrounds[tone],
                        hidden,
                      )}
                      style={{ left: at(value) }}
                    />
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="relative h-5 font-mono text-[0.6875rem]">
        {ticks.map((tick) => (
          <span
            key={tick.value}
            className="ak-ink-60 absolute top-0 grid w-0 justify-center justify-items-center leading-4 whitespace-nowrap"
            style={{ left: at(tick.value) }}
          >
            <span className="h-1 w-px bg-current" />
            {tick.label}
          </span>
        ))}
      </div>
      {/* The label of the guide is the only place that names the limit. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-8 font-mono text-[0.6875rem] leading-4 font-medium">
        {gap && (
          <span
            className="absolute top-7 bottom-0 bg-[repeating-linear-gradient(45deg,currentColor_0_1px,transparent_1px_6px)] opacity-20"
            style={{
              left: at(gap.from),
              width: `calc(${at(gap.to)} - ${at(gap.from)})`,
            }}
          />
        )}
        {guide?.value != null && (
          <span
            data-mark="text"
            className={cx("absolute inset-y-0 w-px", hidden)}
            style={{ left: at(guide.value) }}
          >
            <span className="absolute inset-x-0 top-6 bottom-0 bg-brand" />
            <span className="absolute top-1 left-1/2 w-max -translate-x-1/2 tabular-nums">
              <Ink tone="guide">{guide.label}</Ink>
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
