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
import type { ReactNode } from "react";
import type { Heard } from "./heard.ts";
import { Ink } from "./marks.react.tsx";

export interface HeardTextProps {
  heard: Heard;
  /** Whether it's only around the element that has the focus. */
  quiet?: boolean;
}

/**
 * What a screen reader reads for one element: the name, and then the role and
 * the states. It's not a quote, because each screen reader has its own words.
 * An element that is fine without a name, such as a status, starts with its
 * role.
 */
export function HeardText({ heard, quiet }: HeardTextProps) {
  return (
    <span data-heard className="ak-ink-70 flex flex-wrap gap-x-2 wrap-anywhere">
      {heard.name && (
        <span className={cx(!quiet && "ak-ink-100 font-medium")}>
          {heard.name}
        </span>
      )}
      {heard.name === "" && <Ink tone="space">no name</Ink>}
      <span>{heard.role}</span>
      {heard.states.map((state, index) => (
        // A value or a description can have the same text as a state.
        <span key={`${index}-${state}`}>{state}</span>
      ))}
    </span>
  );
}

export interface HeardLineProps {
  /** Nothing shows without it, but the line keeps its place. */
  heard?: Heard | null;
  /** The longest text of the line, which keeps room for it. */
  longest?: Heard;
  quiet?: boolean;
}

/**
 * The text of a screen reader with room for the longest one, so nothing around
 * it moves when the text changes.
 */
export function HeardLine({ heard, longest, quiet }: HeardLineProps) {
  return (
    <div className="grid min-h-lh min-w-0 *:[grid-area:1/1]">
      {longest && (
        <div aria-hidden className="invisible">
          <HeardText heard={longest} quiet={quiet} />
        </div>
      )}
      {heard && <HeardText heard={heard} quiet={quiet} />}
    </div>
  );
}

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

export interface HeardBarProps {
  className?: string;
  /** A `HeardLine` or a `HeardText` for each element that people hear. */
  children?: ReactNode;
}

/** The bar below a stage with what a screen reader reads on it. */
export function HeardBar({ className, children }: HeardBarProps) {
  return (
    <div className="flex gap-x-3 gap-y-1 border-t border-(--ak-edge) px-3 py-3 text-sm max-sm:flex-col sm:items-center sm:px-4">
      <span className="ak-ink-70 shrink-0 text-xs">Screen reader</span>
      <div
        className={cx(
          "flex min-h-lh min-w-0 flex-wrap content-start gap-x-5 border-(--ak-edge) sm:border-s sm:ps-3",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
