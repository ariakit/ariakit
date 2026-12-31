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
import type { CSSProperties, ReactNode } from "react";
import { createContext, useContext, useRef, useState } from "react";
import { getBand, usePageTracks } from "./page-tracks.react.ts";

interface DrawingContextValue {
  full: boolean;
  active: boolean;
  /** Tells the drawing that its stage scrolls instead of the page. */
  setActive: (active: boolean) => void;
}

const DrawingContext = createContext<DrawingContextValue>({
  full: false,
  active: false,
  setActive: () => {},
});

export function useDrawing() {
  return useContext(DrawingContext);
}

interface PartProps {
  className?: string;
  children?: ReactNode;
}

export interface DrawingProps {
  /** What the drawing shows, for a person who can't see it. */
  label: string;
  /** Whether the drawing goes from one edge of main to the other. */
  full?: boolean;
  children?: ReactNode;
}

/**
 * A measured drawing with everything that belongs to it: the box with its
 * stage, then its controls and its parts below the box.
 */
export function Drawing({ label, full = false, children }: DrawingProps) {
  const ref = useRef<HTMLElement>(null);
  const tracks = usePageTracks(ref, full);
  const [active, setActive] = useState(false);
  const column = getBand(tracks, "content");
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--drawing-column-start": `${column.from}px`,
    "--drawing-column-width": `${column.width}px`,
  };
  return (
    <DrawingContext value={{ full, active, setActive }}>
      <figure
        ref={ref}
        aria-label={label}
        className="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5"
        style={tracks ? style : undefined}
      >
        {children}
      </figure>
    </DrawingContext>
  );
}

export interface DrawingBoxProps extends PartProps {
  /** What is beside the stage, or above it on a narrower window. */
  aside?: ReactNode;
}

/**
 * Holds the stage of a drawing, and what is beside it, with the corners of a
 * code block. A full drawing has no corners, because its ends are the edges of
 * main.
 */
export function DrawingBox({ aside, className, children }: DrawingBoxProps) {
  const { full, active } = useDrawing();
  return (
    <div
      className={cx(
        "ak-layer ak-layer-canvas grid min-w-0 grid-cols-[minmax(0,1fr)]",
        full ? "border-y" : "overflow-clip rounded-xl border",
        // The brand edge shows that the drawing scrolls, not the page, as on a
        // preview card.
        active ? "border-brand" : "border-(--ak-edge)",
        // On a narrower window, the navigation and the panels of the site can
        // leave too little room for two columns.
        aside && "xl:grid-cols-[21rem_minmax(0,1fr)]",
        className,
      )}
    >
      {aside && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-between gap-3 border-(--ak-edge) py-3 max-xl:border-b xl:border-e">
          {aside}
        </div>
      )}
      {children}
    </div>
  );
}

/** The controls of a drawing and the sentence about what they change. */
export function DrawingControls({ className, children }: PartProps) {
  const { full } = useDrawing();
  return (
    <div
      className={cx(
        "grid min-w-0 gap-x-10 gap-y-4 text-sm",
        // The controls of a full drawing stay in the column of the text. Until
        // it's measured, they are in the middle, where the column usually is.
        full &&
          "max-sm:px-4 sm:ms-(--drawing-column-start,auto) sm:me-auto sm:w-(--drawing-column-width,min(100%-2rem,42rem))",
        className,
      )}
    >
      {children}
    </div>
  );
}
