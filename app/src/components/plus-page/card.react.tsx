/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { Logotype } from "#app/icons/logo.react.tsx";
import type { License } from "#app/lib/license.ts";
import { TEAM_SIZE } from "#app/lib/license.ts";
import { plans } from "#app/lib/plans.ts";

/** The surface of a thing on the page. A container has crosshairs instead. */
export const surfaceProps = {
  $layer: true,
  $lighten: true,
  $border: true,
  $borderType: "border",
} as const;

interface PlaceProps {
  children?: ReactNode;
  /** The width of the line until the text is there. */
  width: string;
  className?: string;
}

/** A place for a text, which is a thin line until the text is there. */
function Place({ children, width, className }: PlaceProps) {
  return (
    <span className={cx("relative block min-h-lh", className)}>
      <span
        className={cx(
          "absolute inset-s-0 bottom-[0.3em] h-px origin-left bg-current transition-[scale,opacity] duration-400 ease-out motion-reduce:transition-none",
          children ? "scale-x-0 opacity-0" : "opacity-25",
        )}
        style={{ width }}
      />
      <span
        className={cx(
          "block truncate transition-[opacity,translate] duration-400 ease-out motion-reduce:transition-none",
          !children && "translate-y-1 opacity-0",
        )}
      >
        {children ?? " "}
      </span>
    </span>
  );
}

export interface LicenseCardProps {
  license: License | null;
  /** The person who gets the license. */
  email?: string | null;
  /** The day of the payment. */
  date?: string | null;
  /** The license is paid, which gives the card its color. */
  paid?: boolean;
}

/**
 * The license as a card. Each step of the checkout fills a part of it, and the
 * payment gives it its color. Screen readers skip it, because the line below it
 * has the license and the price as text.
 */
export function LicenseCard({ license, email, date, paid }: LicenseCardProps) {
  const seats = license === "team" ? TEAM_SIZE : license ? 1 : 0;
  return (
    // The container of the sizes in `cqi`, which are parts of the width.
    <div aria-hidden className="@container/card w-full">
      <Frame
        {...surfaceProps}
        {...(paid &&
          ({ $layer: "brand", $mix: false, $lighten: false } as const))}
        $p="none"
        $rounded="0.875rem"
        // The shell around it has square corners.
        $forceRounded
        data-license-card
        // It is 8 by 5. With `aspect-ratio` on an item of the grids around it,
        // Chromium lays out the card more than a thousand times when a text
        // changes anywhere on the page, and the page freezes for a second.
        className="relative h-[62.5cqi] w-full transition-colors duration-700 motion-reduce:transition-none"
      >
        <div className="flex h-full flex-col justify-between p-[6cqi]">
          <div className="flex items-center justify-between">
            <Logotype
              size="1em"
              className={cx(
                "h-[6.5cqi] w-auto overflow-visible fill-none! *:[vector-effect:non-scaling-stroke]",
                paid
                  ? "stroke-current"
                  : "stroke-[color-mix(in_oklab,var(--ak-text)_65%,var(--ak-layer))]",
              )}
            />
            <span className="text-[4cqi] font-medium">Plus</span>
          </div>
          <div className="grid gap-[3.5cqi]">
            <Place
              width="7ch"
              className="text-[12cqi] leading-none font-medium tracking-[-0.045em]"
            >
              {license && plans[license].name}
            </Place>
            <span className="grid w-full grid-cols-10 gap-[1cqi]">
              {Array.from({ length: TEAM_SIZE }, (_, index) => (
                <span
                  key={index}
                  className={cx(
                    "h-[3.5cqi] border transition-[background-color,opacity] duration-300 motion-reduce:transition-none",
                    index >= seats && "border-current opacity-25",
                    index < seats &&
                      (paid
                        ? "border-current bg-current"
                        : "border-brand bg-brand"),
                  )}
                  style={{ transitionDelay: `${index * 35}ms` }}
                />
              ))}
            </span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 text-[4cqi]">
            <Place width="16ch">{email}</Place>
            <Place width="6ch" className="min-w-[6ch] text-end tabular-nums">
              {date}
            </Place>
          </div>
        </div>
      </Frame>
    </div>
  );
}
