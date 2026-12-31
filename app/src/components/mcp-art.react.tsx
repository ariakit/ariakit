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

// The lines along the four sides of the square in the middle, which go on past
// its corners. Each is on half a pixel, so it paints one whole pixel.
const lines = ["M0 200.5H480", "M480 279.5H0", "M200.5 480V0", "M279.5 0V480"];

const corners = [
  [200.5, 200.5],
  [279.5, 200.5],
  [200.5, 279.5],
  [279.5, 279.5],
] as const;

function getSignalStyle(index: number) {
  return {
    animationDuration: `${3.2 + (index % 3) * 0.6}s`,
    animationDelay: `${index * -0.9}s`,
  };
}

export interface McpArtProps {
  className?: string;
}

/**
 * The picture of the MCP part of a panel: the mark in a square with a crosshair
 * on each corner, and signals that move along the lines of the square. The
 * lines fade out around it. Place it by its middle, 15rem from each of its
 * edges.
 */
export function McpArt({ className }: McpArtProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 480 480"
      fill="none"
      className={cx(
        "pointer-events-none size-120 mask-radial-from-15% mask-radial-to-65% mask-circle",
        className,
      )}
    >
      <g className="stroke-(--ak-edge)">
        {lines.map((line) => (
          <path key={line} d={line} />
        ))}
      </g>
      <g
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="18 242"
        className="stroke-brand motion-reduce:hidden"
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
      <g className="stroke-current">
        {corners.map(([x, y]) => (
          <path
            key={`${x} ${y}`}
            opacity="0.55"
            d={`M${x - 6.5} ${y}h13M${x} ${y - 6.5}v13`}
          />
        ))}
      </g>
      <McpIcon
        x="220"
        y="220"
        width="40"
        height="40"
        className="text-brand"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}
