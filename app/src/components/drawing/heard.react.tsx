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
import type { Heard } from "./heard.ts";
import { Ink } from "./marks.react.tsx";

export interface HeardTextProps {
  heard: Heard;
  /** Whether it's only around the element that has the focus. */
  quiet?: boolean;
}

/**
 * What a screen reader reads for one element: the name, and then the role and
 * the states. It's not a quote, because each screen reader has its own words.
 */
export function HeardText({ heard, quiet }: HeardTextProps) {
  return (
    <span data-heard className="ak-ink-70 flex flex-wrap gap-x-2">
      {heard.name ? (
        <span className={cx(!quiet && "ak-ink-100 font-medium")}>
          {heard.name}
        </span>
      ) : (
        <Ink tone="space">no name</Ink>
      )}
      <span>{heard.role}</span>
      {heard.states.map((state) => (
        <span key={state}>{state}</span>
      ))}
    </span>
  );
}
