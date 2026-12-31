/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { BoundingBox } from "@ariakit/ui/components/bounding-box.ariakit.react";
import { cx } from "clava";
import type { ComponentProps } from "react";
import { LogoIcon, Logotype } from "#app/icons/logo.react.tsx";

export interface PlusLogoProps extends ComponentProps<"span"> {}

/**
 * The symbol, "ariakit", and "Plus" as one line of text. The font size is the
 * height of the "ariakit" outline, so all the other sizes are parts of it.
 *
 * In that outline, the letters stand on its bottom edge, the "k" is 0.958 tall,
 * and the "a" is 0.675 tall. Geist at 1.33 has an "l" of 0.94 and a "u" of
 * 0.71, so the two words have the same lines at the top, in the middle, and at
 * the bottom.
 */
export function PlusLogo({ className, ...props }: PlusLogoProps) {
  return (
    <span
      className={cx(
        "inline-flex items-baseline leading-none whitespace-nowrap",
        className,
      )}
      {...props}
    >
      <span className="sr-only">Ariakit Plus</span>
      {/* The symbol is taller than the letters. This puts its center on the
          center of the "k". */}
      <LogoIcon
        size="1.5em"
        className="relative top-[0.271em] me-[0.42em] shrink-0"
      />
      <Logotype size="1em" className="shrink-0 text-current!" />
      <span
        aria-hidden
        className="relative ms-[0.56em] text-[1.33em] leading-none font-[450] tracking-[-0.02em]"
      >
        Plus
        {/* As if a design tool selected the word. */}
        <BoundingBox
          $corners
          $edge="brand"
          $edgeRaw
          className="absolute -inset-x-[0.24em] -inset-y-[0.12em]"
        />
      </span>
    </span>
  );
}
