/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { cx } from "clava";
import type { ReactNode } from "react";

/**
 * The width of the content, between the gutters. The text of a wide screen gets
 * no longer lines, and a box stays small enough to see all of it.
 */
export const contentClass = "mx-auto w-full max-w-[80rem]";

export interface SectionProps {
  id?: string;
  title?: ReactNode;
  lead?: ReactNode;
  /** The action of the section, such as a button to all examples. */
  end?: ReactNode;
  children?: ReactNode;
}

/**
 * A part of the page, as wide as the content. Its title starts at the edge of
 * the content, and its action is at the end of the same row.
 */
export function Section({ id, title, lead, end, children }: SectionProps) {
  return (
    <section id={id} className="min-w-0 scroll-mt-28 px-(--app-gutter)">
      <div
        className={cx(
          "grid grid-cols-[minmax(0,1fr)] gap-10 max-sm:gap-8",
          contentClass,
        )}
      >
        {title && (
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div className="grid max-w-[42rem] gap-2">
              <Heading $level={1} render={<h2 />}>
                {title}
              </Heading>
              {lead && <HeadingDescription>{lead}</HeadingDescription>}
            </div>
            {end}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
