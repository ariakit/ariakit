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
import type { ReactNode } from "react";

export interface BuildPartProps {
  /** Whether the agent built it. Until then, only its outline shows. */
  there: boolean;
  className?: string;
  children: ReactNode;
}

/** A part of a UI that an agent builds. */
export function BuildPart({ there, className, children }: BuildPartProps) {
  return (
    <div className={cx("relative min-w-0", className)}>
      <div
        aria-hidden
        className={cx(
          "pointer-events-none absolute inset-0 rounded-xl border border-current/10 transition-opacity duration-500",
          there && "opacity-0",
        )}
      />
      <div
        inert={!there}
        className={cx(
          "h-full transition-opacity duration-500 ease-out motion-reduce:transition-none",
          !there && "opacity-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}
