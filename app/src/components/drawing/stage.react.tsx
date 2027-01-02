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
import { useCallback, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { useInactiveScroll } from "#app/lib/inactive-scroll.react.ts";
import { useDrawing } from "./drawing.react.tsx";
import { useEntrance } from "./entrance.react.ts";

/** Whether people can scroll something in the element up and down. */
function hasVerticalScroll(element: HTMLElement | null) {
  // The wheel scrolls the page above an inert picture.
  for (const child of element?.querySelectorAll(":not([inert] *)") ?? []) {
    if (child.scrollHeight <= child.clientHeight) continue;
    if (/auto|scroll/.test(getComputedStyle(child).overflowY)) return true;
  }
  return false;
}

export interface StageProps {
  /** Gets the element whose pixels the drawing measures in. */
  ref?: RefObject<HTMLDivElement | null>;
  /**
   * The lines and the values over the subject. Without the picture, they are
   * only loose numbers, so assistive technologies skip them, and the controls
   * or the caption must say the result.
   */
  overlay?: ReactNode;
  children?: ReactNode;
}

/**
 * The sheet of a measured drawing. As in a preview card, the subject scrolls up
 * and down only after a click in it, so it doesn't catch a person who scrolls
 * the page.
 */
export function Stage({ ref, overlay, children }: StageProps) {
  const { setActive, seen } = useDrawing();
  const subjectRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  useEntrance(overlayRef, seen);
  const onActiveChange = useCallback(
    (active: boolean) => {
      setActive(active && hasVerticalScroll(subjectRef.current));
    },
    [setActive],
  );
  useInactiveScroll(subjectRef, onActiveChange);
  return (
    <div ref={ref} className="relative min-w-0 overflow-clip">
      <div
        ref={subjectRef}
        // A click anywhere on the subject moves focus into it, which lets it
        // scroll.
        tabIndex={-1}
        className="outline-none"
      >
        {children}
      </div>
      {/* The tags read the width of the stage from this container. */}
      <div
        ref={overlayRef}
        aria-hidden
        className={cx(
          "pointer-events-none absolute inset-0 @container",
          !seen && "opacity-0",
        )}
      >
        {overlay}
      </div>
    </div>
  );
}
