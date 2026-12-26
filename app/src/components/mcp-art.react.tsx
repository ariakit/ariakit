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
import { McpIcon } from "#app/icons/mcp.react.tsx";

// The lines go from the chip to the edges of the picture. The ones at the
// bottom stay clear of the buttons, which show what is behind them.
const lines = [
  "M406 112H440L480 72",
  "M406 130H480",
  "M406 148H436L480 192",
  "M352 94V70L300 18V0",
  "M370 94V0",
  "M388 94V60L448 0",
  "M352 166V188L408 244V288",
  "M370 166V184L430 244V288",
  "M388 166V180L452 244V288",
  "M334 112H290L230 52H150",
  "M334 130H240",
  "M334 148H312L294 166",
];

function getSignalStyle(index: number) {
  return {
    animationDuration: `${2.6 + (index % 4) * 0.5}s`,
    animationDelay: `${index * -0.7}s`,
  };
}

export interface McpArtProps {
  className?: string;
}

/**
 * The picture behind the MCP part of a panel: the mark as a chip, with signals
 * that move along its lines. In one column, it stands on the bottom of its box,
 * so the row with the buttons can show its own piece of it and keep that piece
 * while it stays at the top of the panel. Each copy starts at the same time, so
 * their signals match.
 */
export function McpArt({ className }: McpArtProps) {
  return (
    <div
      aria-hidden
      className={cx("absolute overflow-clip bg-(--ak-layer)", className)}
    >
      <div className="absolute inset-x-0 bottom-0 h-72 @3xl/panel:h-full">
        <div className="absolute -right-24 -bottom-30 size-112 bg-[radial-gradient(closest-side,oklch(from_var(--color-brand)_l_c_h/0.28),transparent)] opacity-60 @3xl/panel:-top-24 @3xl/panel:bottom-auto @3xl/panel:size-160 dark:opacity-100" />
        <svg
          viewBox="0 0 480 288"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className={cx(
            // In a narrow box, the chip moves away from the text.
            "absolute right-[min(0px,(100%-28rem)/2)] bottom-0 h-72 w-120 text-brand",
            // The text is at the end of the column. In a tall one, the picture
            // is at the top, and in a short one, it stands on the bottom, so
            // the chip stays clear of the text.
            "@3xl/panel:top-[min(0px,100%-18rem)] @3xl/panel:bottom-auto @3xl/panel:h-full @3xl/panel:max-h-96 @3xl/panel:min-h-72 @3xl/panel:w-auto",
            "@3xl/panel:mask-b-from-60% @3xl/panel:mask-b-to-80%",
          )}
        >
          <g opacity="0.4">
            {lines.map((line) => (
              <path key={line} d={line} />
            ))}
          </g>
          <g
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="14 246"
            className="motion-reduce:hidden"
          >
            {lines.map((line, index) => (
              <path
                key={line}
                d={line}
                className="animate-[mcp-signal_3s_linear_infinite]"
                style={getSignalStyle(index)}
              />
            ))}
          </g>
          <g fill="currentColor" stroke="none">
            <circle cx="150" cy="52" r="3" />
            <circle cx="240" cy="130" r="3" />
            <circle cx="294" cy="166" r="3" />
            <rect x="334" y="94" width="72" height="72" rx="16" />
          </g>
          <McpIcon
            x="350"
            y="110"
            width="40"
            height="40"
            fill="white"
            stroke="none"
          />
        </svg>
      </div>
    </div>
  );
}
