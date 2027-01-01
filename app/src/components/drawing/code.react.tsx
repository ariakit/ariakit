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
import { backgrounds } from "./marks.react.tsx";
import type { Tone } from "./marks.react.tsx";

export interface CodeLine {
  code: string;
  /** Links the line to the marks of this color. */
  tone?: Tone;
  depth?: number;
}

/** The code of what a drawing shows, with the values that change. */
export function CodeLines({ lines }: { lines: CodeLine[] }) {
  return (
    <ol
      aria-label="Code"
      className="grid grid-cols-[minmax(0,1fr)] content-start font-mono text-xs"
    >
      {lines.map(({ code, tone, depth = 0 }, index) => (
        <li
          key={index}
          className={cx(
            "flex h-7 items-center gap-2 pe-3",
            !tone && "ak-ink-60",
          )}
          style={{ paddingInlineStart: `${1 + depth * 1.125}rem` }}
        >
          {tone && (
            <span
              aria-hidden
              className={cx(
                "-ms-1 h-3.5 w-0.5 shrink-0 forced-color-adjust-none",
                backgrounds[tone],
              )}
            />
          )}
          <span className="truncate">{code}</span>
        </li>
      ))}
    </ol>
  );
}
