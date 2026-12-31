/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { RefObject } from "react";
import { useEffect } from "react";

const LINK_SELECTOR = "[data-app-toc-link]";
// The elements with a line for each row, in the same order.
const RAIL_SELECTOR = "[data-app-toc-rail]";
// The line and the label of a row. The link around them doesn't change, so a
// scroll restyles only these two.
const AMOUNT_SELECTOR = "[data-app-toc-amount]";
const AMOUNT_PROPERTY = "--app-toc-amount";

export interface TocSection {
  /** The distance from the top of the screen to the heading. */
  top: number;
  /**
   * The distance from the top of the screen to where a link puts the heading.
   */
  anchor: number;
  /** The depth of the row, from 0. A section holds the deeper ones after it. */
  level: number;
}

export interface GetTocAmountsParams {
  sections: TocSection[];
  /** The height of the screen. */
  height: number;
  scrollTop: number;
  /** How far the page can scroll. */
  scrollMax: number;
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Returns how much each section is the one being read, from 0 to 1. A section
 * is at 1 while its heading is at the anchor, which is where a link to it puts
 * it, and for as long as it fills the screen from there. It grows on its way up
 * to the anchor, and shrinks as its end comes near it. Two sections on one row,
 * such as the examples of a gallery, have the same amount.
 */
export function getTocAmounts({
  sections,
  height,
  scrollTop,
  scrollMax,
}: GetTocAmountsParams) {
  return sections.map(({ top, anchor, level }, index) => {
    const range = Math.max(1, height - anchor);
    // The last headings can't reach the anchor, because the page ends before.
    // So over the last screen, the place that counts moves down to them.
    const slide = Math.max(1, Math.min(range, scrollMax));
    const progress = scrollMax > 0 ? 1 - (scrollMax - scrollTop) / slide : 0;
    const line = anchor + range * clamp(progress);
    const next = sections.find((section, nextIndex) => {
      if (nextIndex <= index) return false;
      // The headings of one row are less than a pixel apart.
      return section.level <= level && section.top > top + 1;
    });
    // More than a pixel, because scroll positions have fractions.
    if (top > line + 1) return clamp(1 - (top - line) / range);
    // Nothing comes after the last section, so it doesn't make way.
    if (!next) return 1;
    const end = next.top;
    const length = Math.min(range, end - top);
    const visible = Math.min(end, height) - Math.max(top, anchor);
    const share = clamp(visible / Math.max(1, length));
    if (end > line) return share;
    return share * clamp(1 - (line - end) / range);
  });
}

export interface UseTocLinesParams {
  /** The table of contents. */
  ref: RefObject<HTMLElement | null>;
  /** The rows, which the page can change. */
  entries: unknown;
}

/**
 * Sets how much each row of the table of contents is the one being read, on its
 * line, on its label, and on its line in each rail of the page. It writes the
 * styles itself, so a scroll doesn't render the rows.
 */
export function useTocLines({ ref, entries }: UseTocLinesParams) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const controller = new AbortController();
    const { signal } = controller;
    let frame = 0;
    // The place of a heading after a click on its link, which changes only with
    // the size of the screen.
    let anchors = new WeakMap<Element, number>();

    const getAnchor = (target: Element) => {
      const known = anchors.get(target);
      if (known != null) return known;
      const page = getComputedStyle(document.documentElement);
      const padding = Number.parseFloat(page.scrollPaddingTop) || 0;
      const { scrollMarginTop } = getComputedStyle(target);
      const anchor = padding + (Number.parseFloat(scrollMarginTop) || 0);
      anchors.set(target, anchor);
      return anchor;
    };

    const update = () => {
      frame = 0;
      if (!root.checkVisibility()) return;
      const page = document.documentElement;
      const rails = document.querySelectorAll(RAIL_SELECTOR);
      const rows = [...root.querySelectorAll<HTMLAnchorElement>(LINK_SELECTOR)];
      const found = rows.flatMap((link, index) => {
        const id = decodeURIComponent(link.hash.slice(1));
        const target = document.getElementById(id);
        if (!target) return [];
        const parts = [...link.querySelectorAll<HTMLElement>(AMOUNT_SELECTOR)];
        for (const rail of rails) {
          const railLine = rail.children[index];
          if (railLine instanceof HTMLElement) {
            parts.push(railLine);
          }
        }
        return { parts, target, level: Number(link.dataset.level) };
      });
      const amounts = getTocAmounts({
        height: page.clientHeight,
        scrollTop: page.scrollTop,
        scrollMax: page.scrollHeight - page.clientHeight,
        sections: found.map(({ target, level }) => {
          const { top } = target.getBoundingClientRect();
          return { top, anchor: getAnchor(target), level };
        }),
      });
      for (const [index, { parts }] of found.entries()) {
        const amount = (amounts[index] ?? 0).toFixed(3);
        for (const part of parts) {
          if (part.style.getPropertyValue(AMOUNT_PROPERTY) === amount) continue;
          part.style.setProperty(AMOUNT_PROPERTY, amount);
        }
      }
    };

    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    const onResize = () => {
      anchors = new WeakMap();
      schedule();
    };

    document.addEventListener("scroll", schedule, { passive: true, signal });
    window.addEventListener("resize", onResize, { signal });
    // Content that loads moves the headings without a scroll.
    const observer = new ResizeObserver(onResize);
    observer.observe(document.body);
    observer.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controller.abort();
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the rows
  }, [ref, entries]);
}
