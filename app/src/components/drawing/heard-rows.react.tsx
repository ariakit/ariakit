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
import type { CSSProperties, ReactNode } from "react";
import { Drawing, DrawingBox } from "./drawing.react.tsx";
import { HeardLine } from "./heard.react.tsx";
import { readHeard } from "./heard.ts";
import type { Heard } from "./heard.ts";
import { useMeasure } from "./measure.ts";

const columns =
  "grid gap-x-6 px-4 sm:grid-cols-[var(--heard-width)_minmax(0,1fr)]";

export interface HeardRowsProps {
  /** What the drawing shows, for a person who can't see it. */
  label: string;
  /** The width of the elements, which are above the lines on a phone. */
  width?: string;
  children: ReactNode;
}

/**
 * A drawing that compares what a screen reader reads for several elements, in a
 * `HeardRow` for each one.
 */
export function HeardRows({ label, width = "8rem", children }: HeardRowsProps) {
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--heard-width": width,
  };
  return (
    <Drawing label={label}>
      <DrawingBox>
        <div className="text-sm" style={style}>
          <div
            aria-hidden
            className={cx(
              columns,
              "ak-ink-70 border-b border-(--ak-edge) py-2 text-xs max-sm:hidden",
            )}
          >
            <span>On the page</span>
            <span>Screen reader</span>
          </div>
          <ul className="grid">{children}</ul>
        </div>
      </DrawingBox>
    </Drawing>
  );
}

export interface HeardRowProps {
  /** What the row shows on the page. */
  element: ReactNode;
  /**
   * Finds what a screen reader reads in it, such as `button`. More than one
   * selector gives a line for each.
   */
  selector: string | string[];
  /**
   * The longest text that a screen reader reads for each one, which keeps room
   * for it, so nothing moves when the text changes.
   */
  longest?: Heard | Heard[];
  /** What to learn from the row. */
  children: ReactNode;
}

/** One element of `HeardRows`, and what a screen reader reads for it. */
export function HeardRow({
  element,
  selector,
  longest = [],
  children,
}: HeardRowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const selectors = [selector].flat();
  const rooms = [longest].flat();
  const lines = useMeasure(ref, (container) =>
    selectors.map((selector) => {
      const element = container.querySelector(selector);
      // People hear nothing for a message that isn't there yet.
      if (element?.matches("[role=status]:empty, [role=alert]:empty")) {
        return null;
      }
      return element && readHeard(element);
    }),
  );
  return (
    <li
      className={cx(
        columns,
        "items-center gap-y-3 border-(--ak-edge) py-4 not-first:border-t",
      )}
    >
      <div ref={ref} className="flex min-w-0">
        {element}
      </div>
      <div className="grid gap-1.5">
        {/* On a phone, the header with this label has no place. */}
        <span className="ak-ink-70 text-xs sm:sr-only">Screen reader</span>
        {selectors.map((selector, index) => (
          <HeardLine
            key={selector}
            heard={lines?.[index]}
            longest={rooms[index]}
          />
        ))}
        <p className="ak-ink-80 text-pretty [&_code]:whitespace-nowrap">
          {children}
        </p>
      </div>
    </li>
  );
}
