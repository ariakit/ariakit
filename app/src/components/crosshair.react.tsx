/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { BoundingBoxProps } from "@ariakit/ui/components/bounding-box.ariakit.react";
import { BoundingBox } from "@ariakit/ui/components/bounding-box.ariakit.react";
import { cx } from "clava";
import type { ComponentProps } from "react";

export interface CrosshairProps extends Omit<BoundingBoxProps, "recipe"> {
  /** Draws the outline and the crosshairs in the brand color. */
  active?: boolean;
}

/**
 * A square outline with a crosshair on each corner, over the box around it. The
 * outline is outside that box, one line wide, so two boxes with a gap of one
 * line share the line and the crosshairs between them. It's a bounding box
 * whose squares are crosshairs. See crosshair.css.
 */
export function Crosshair({ active, className, ...props }: CrosshairProps) {
  return (
    <BoundingBox
      data-crosshair
      data-selected={active || undefined}
      $corners
      // The boxes have room for the crosshairs at both sides, so none of them
      // has to move in at the edge of the screen.
      $sticky={false}
      {...props}
      className={cx("absolute inset-0", className)}
    />
  );
}

export interface CrosshairBoxProps extends ComponentProps<"div"> {
  active?: boolean;
}

/** A square box with a crosshair on each corner. */
export function CrosshairBox({
  active,
  className,
  children,
  ...props
}: CrosshairBoxProps) {
  return (
    <div
      data-crosshair-box
      {...props}
      className={cx("relative min-w-0", className)}
    >
      {children}
      <Crosshair active={active} />
    </div>
  );
}
