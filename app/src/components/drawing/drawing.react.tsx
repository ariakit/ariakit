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
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { useSeen } from "./entrance.react.ts";
import { getBand, usePageTracks } from "./page-tracks.react.ts";

interface DrawingContextValue {
  full: boolean;
  bleed: boolean;
  active: boolean;
  /** Tells the drawing that its stage scrolls instead of the page. */
  setActive: (active: boolean) => void;
  /** Whether a person saw enough of the drawing for its marks to show. */
  seen: boolean;
}

const DrawingContext = createContext<DrawingContextValue>({
  full: false,
  bleed: false,
  active: false,
  setActive: () => {},
  seen: true,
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
  /** Whether the drawing goes from one gutter of main to the other. */
  full?: boolean;
  /**
   * Whether a full drawing covers the gutters too, such as to show the lines of
   * the page in their places. It leaves only the room for its crosshairs, which
   * main would clip.
   */
  bleed?: boolean;
  children?: ReactNode;
}

/**
 * A measured drawing with everything that belongs to it: the box with its
 * stage, then its controls and its parts below the box.
 */
export function Drawing({
  label,
  full = false,
  bleed = false,
  children,
}: DrawingProps) {
  const ref = useRef<HTMLElement>(null);
  const tracks = usePageTracks(ref, full);
  const [active, setActive] = useState(false);
  const seen = useSeen(ref);
  const column = getBand(tracks, "content");
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--drawing-column-start": `${column.from}px`,
    "--drawing-column-width": `${column.width}px`,
  };
  return (
    <DrawingContext value={{ full, bleed, active, setActive, seen }}>
      <figure
        ref={ref}
        aria-label={label}
        className={cx(
          "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5",
          full ? "mx-(--drawing-margin) my-0" : "m-0",
          bleed
            ? "[--drawing-margin:calc(var(--crosshair-arm)+1px)]"
            : "[--drawing-margin:var(--app-gutter)]",
        )}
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
 * Holds the stage of a drawing, and what is beside it, in a square box with a
 * crosshair on each corner.
 */
export function DrawingBox({ aside, className, children }: DrawingBoxProps) {
  const { active } = useDrawing();
  return (
    // The brand color shows that the drawing scrolls, not the page, as on a
    // preview card.
    <CrosshairBox active={active}>
      <div
        // The size of the shells in it. See app-shell.css.
        data-drawing-box
        className={cx(
          "ak-layer ak-layer-canvas grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-clip",
          // On a narrower window, the navigation and the contents of the site
          // can leave too little room for two columns.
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
    </CrosshairBox>
  );
}

/** The controls of a drawing and the sentence about what they change. */
export function DrawingControls({ className, children }: PartProps) {
  const { full, bleed } = useDrawing();
  return (
    <div
      className={cx(
        "grid min-w-0 gap-x-10 gap-y-4 text-sm",
        // The controls of a full drawing stay in the column of the text. Until
        // it's measured, they are in the middle, where the column usually is.
        full &&
          "sm:ms-(--drawing-column-start,auto) sm:me-auto sm:w-(--drawing-column-width,min(100%-2rem,42rem))",
        bleed && "max-sm:px-[calc(var(--app-gutter)-var(--drawing-margin))]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface DrawingStatusProps extends PartProps {
  /**
   * All the texts that it can show, which keep room for the longest one at any
   * width. Without them, it keeps room for a number of `lines`.
   */
  texts?: ReactNode[];
  /** The lines of its longest text. On a phone, there's always room for 3. */
  lines?: 2 | 3;
}

/**
 * The sentence about what the controls change. It keeps its height when the
 * text changes, so the control in use and the page below stay in place.
 */
export function DrawingStatus({
  texts,
  lines = 2,
  className,
  children,
}: DrawingStatusProps) {
  return (
    <div
      className={cx(
        "ak-ink-80 grid text-sm *:[grid-area:1/1]",
        !texts && "min-h-[3lh]",
        !texts && lines === 2 && "sm:min-h-[2lh]",
        className,
      )}
    >
      <p role="status">{children}</p>
      {texts?.map((text, index) => (
        <p key={index} className="invisible">
          {text}
        </p>
      ))}
    </div>
  );
}
