/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AppHeading, AppTocData } from "#app/lib/app.ts";
import { APP_TOP_ID } from "#app/lib/app.ts";

export interface AppTocEntry extends AppHeading {
  children: AppTocEntry[];
}

/**
 * Nests each heading under the closest earlier heading of a lower depth. The
 * title of the page is one of the top rows, not a parent of the others.
 */
export function getTocEntries({ title, headings }: AppTocData) {
  const entries: AppTocEntry[] = [];
  if (title) {
    entries.push({ slug: APP_TOP_ID, text: title, depth: 1, children: [] });
  }
  const parents: AppTocEntry[] = [];
  for (const heading of headings) {
    const entry = { ...heading, children: [] };
    while (parents.length) {
      const parent = parents.at(-1);
      if (parent && parent.depth < heading.depth) break;
      parents.pop();
    }
    const parent = parents.at(-1);
    if (parent) {
      parent.children.push(entry);
    } else {
      entries.push(entry);
    }
    parents.push(entry);
  }
  return entries.map(movePlusToGallery);
}

/**
 * Whether the entry is the heading of the gallery, which holds the examples.
 */
export function isGalleryEntry(entry: AppTocEntry) {
  return entry.children.some((child) => child.number != null);
}

// When all examples of a page need Ariakit Plus, their heading says it once.
function movePlusToGallery(entry: AppTocEntry): AppTocEntry {
  const plus =
    isGalleryEntry(entry) && entry.children.every(({ plus }) => plus);
  if (!plus) {
    return { ...entry, children: entry.children.map(movePlusToGallery) };
  }
  const children = entry.children.map((child) => ({ ...child, plus: false }));
  return { ...entry, plus, children };
}

export interface TocRailLine {
  slug: string;
  level: number;
}

/** Returns the rows in the order in which they show, with their levels. */
export function getTocRailLines(
  entries: AppTocEntry[],
  level = 0,
): TocRailLine[] {
  return entries.flatMap(({ slug, children }) => {
    return [{ slug, level }, ...getTocRailLines(children, level + 1)];
  });
}
