/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ReactNode } from "react";
import { HeardLine } from "./heard.react.tsx";
import type { Heard } from "./heard.ts";
import { Ink } from "./marks.react.tsx";

export interface HeardPart {
  /** What a screen reader reads for the part, once it's measured. */
  heard?: Heard;
  /**
   * The longest text of its line, so nothing moves when the text shows or
   * changes.
   */
  longest: Heard;
  /** What to learn from the part. */
  note: ReactNode;
}

export interface HeardPartsProps {
  label: string;
  parts: HeardPart[];
}

/**
 * The parts of one component in the order that a screen reader reads them. Each
 * part has the number of its tag on the stage above the list.
 */
export function HeardParts({ label, parts }: HeardPartsProps) {
  return (
    <div className="border-t border-(--ak-edge) text-sm">
      <div
        aria-hidden
        className="ak-ink-70 border-b border-(--ak-edge) px-4 py-2 text-xs"
      >
        Screen reader
      </div>
      <ol aria-label={label} className="grid">
        {parts.map(({ heard, longest, note }, index) => (
          <li
            key={index}
            className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-3 border-(--ak-edge) px-4 py-4 not-first:border-t"
          >
            <span
              aria-hidden
              className="font-mono text-xs leading-5 tabular-nums"
            >
              <Ink tone="space">{index + 1}</Ink>
            </span>
            <div className="grid gap-1.5">
              <HeardLine heard={heard} longest={longest} />
              <p className="ak-ink-80 text-pretty [&_code]:whitespace-nowrap">
                {note}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
