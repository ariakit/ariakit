/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useEffect, useState } from "react";
import type { RefObject } from "react";

export interface PageTracks {
  /** Where each named line of the page grid is, from the start of its body. */
  lines: Map<string, number>;
  /** Where the element that reads the grid is, from the same place. */
  start: number;
  /** The width of the element that reads the grid. */
  width: number;
}

/**
 * Reads the grid that lays out the page. The computed style has the name and
 * the size of each track, such as `[content-start] 672px [content-end] 16px`.
 */
function readTracks(body: HTMLElement, element: HTMLElement): PageTracks {
  const style = getComputedStyle(body);
  const lines = new Map<string, number>();
  let position = Number.parseFloat(style.paddingLeft) || 0;
  const pattern = /\[([^\]]+)\]|([\d.]+)px/g;
  for (const [, names, size] of style.gridTemplateColumns.matchAll(pattern)) {
    if (size) {
      position += Number.parseFloat(size);
      continue;
    }
    for (const name of names?.split(" ") ?? []) {
      lines.set(name, position);
    }
  }
  const { left } = body.getBoundingClientRect();
  // The full width can go past the grid, over the table of contents. See
  // toc.css.
  const full = element.closest(".ui-shell-full")?.getBoundingClientRect();
  if (full) {
    lines.set("full-start", full.left - left);
    lines.set("full-end", full.right - left);
  }
  const rect = element.getBoundingClientRect();
  return { lines, start: rect.left - left, width: rect.width };
}

/** Follows the lines of the page around an element, unless it's disabled. */
export function usePageTracks(
  ref: RefObject<HTMLElement | null>,
  enabled = true,
) {
  const [tracks, setTracks] = useState<PageTracks | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const element = ref.current;
    const body = element?.closest<HTMLElement>(".ui-shell-main-body");
    if (!element || !body) return;
    const update = () => setTracks(readTracks(body, element));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(body);
    // The column moves inside main while a sidebar opens, also when main keeps
    // its size, such as when two sidebars change at once.
    body.addEventListener("transitionend", update);
    return () => {
      observer.disconnect();
      body.removeEventListener("transitionend", update);
    };
  }, [ref, enabled]);
  return tracks;
}

/**
 * Returns the place of a band of the page, from the start of the element that
 * reads the tracks, such as a full drawing.
 */
export function getBand(tracks: PageTracks | null, band: string) {
  const origin = tracks?.start ?? 0;
  const from = (tracks?.lines.get(`${band}-start`) ?? 0) - origin;
  const to = (tracks?.lines.get(`${band}-end`) ?? 0) - origin;
  return { from, to, width: to - from };
}
