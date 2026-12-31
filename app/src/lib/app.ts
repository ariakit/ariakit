/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { NavIcon } from "./nav-icons.ts";
import type { RecipeCategory } from "./recipe-categories.ts";

export interface AppLink {
  href: string;
  label: string;
  current: boolean;
  /**
   * The path of the pages where the link is current, when they are not the
   * pages under `href`, such as the pages of a section that links to its first
   * page.
   */
  currentPath?: string;
  /**
   * The number of examples on the page, which shows at the end of the link.
   */
  count?: number;
  /**
   * Whether all examples of the page need Ariakit Plus. The link then shows a
   * badge in place of their number.
   */
  plus?: boolean;
  /**
   * The category of the page, such as `forms`. Adjacent links of a navigation
   * group with the same category show under one heading.
   */
  category?: RecipeCategory;
  /** The icon before the link label, such as `square-check`. */
  icon?: NavIcon;
  /**
   * The examples of the page, in page order, which an `AppNavigationCard` shows
   * while the mouse pointer rests on the link.
   */
  examples?: AppLinkExample[];
}

/** An example that a navigation card shows from its preview page. */
export interface AppLinkExample {
  title: string;
  /** The URL of the example in the gallery of its page. */
  href: string;
  /** The URL of the preview page of the example. */
  previewHref: string;
  /** Whether the preview fills a whole page, such as an app shell. */
  fullscreen?: boolean;
}

/**
 * Returns the path as links write it, with a trailing slash. Astro serves
 * routes with and without one.
 */
export function getLinkPathname(pathname: string) {
  return pathname.replace(/\/?$/, "/");
}

/**
 * Returns whether the link is current on the page with the given path: on its
 * own page and on nested pages, such as the API reference pages of a component.
 */
export function isCurrentLink(
  link: Pick<AppLink, "href" | "currentPath">,
  pathname: string,
) {
  return pathname.startsWith(link.currentPath ?? link.href);
}

export interface AppNavigationGroup {
  /** The first links of a section show right under its name, with no label. */
  label?: string;
  links: AppLink[];
}

/**
 * A section of the site, such as Components. It has no page of its own, so it
 * links to its first page.
 */
export interface AppNavigationSection extends AppLink {
  groups: AppNavigationGroup[];
}

export interface AppHeading {
  slug: string;
  text: string;
  depth: number;
  /**
   * The number of an example in the gallery, such as `01`, which its row in the
   * table of contents shows.
   */
  number?: string;
  /** Whether the heading is of an example that needs Ariakit Plus. */
  plus?: boolean;
}

/** A column count of the gallery grid with more than one column. */
export type AppGalleryColumns = 2 | 3 | 4;

/**
 * The place of a tile in the gallery grid for each column count with more than
 * one column. With one column, each tile takes its own row.
 */
export interface AppGalleryTile {
  /** The number of the tile in the gallery, from 1. */
  number: number;
  /** The number of columns that the tile spans. */
  spans: Record<AppGalleryColumns, number>;
  /** The column that the tile starts in, from 1. */
  columns: Record<AppGalleryColumns, number>;
}

/**
 * The id of the script element that holds the `AppTocData` of the page. The
 * table of contents stays across pages, and reads the data of the page that
 * shows.
 */
export const APP_TOC_DATA_ID = "app-toc-data";

/** The table of contents of a page. */
export interface AppTocData {
  /** The title of the page, which links to the top of the page. */
  title?: string;
  headings: AppHeading[];
}

/** Returns whether the value read from a page is the data of its contents. */
export function isAppTocData(value: unknown): value is AppTocData {
  if (typeof value !== "object") return false;
  if (value == null) return false;
  if (!("headings" in value)) return false;
  return Array.isArray(value.headings);
}

/**
 * A preview card in the gallery of a page, which the table of contents lists
 * under the examples heading.
 */
export interface AppExample {
  previewId: string;
  title: string;
  /** Whether the code of the example needs Ariakit Plus. */
  plus?: boolean;
  /** Whether the preview fills a page, such as an app shell. */
  fullscreen?: boolean;
  /** Whether the card is a tile of a gallery grid. */
  tile?: boolean;
  /** Whether the card takes a whole row, with `class="col-span-full"`. */
  wide?: boolean;
}

/**
 * Returns the slug, or the slug with the first free numeric suffix when the
 * page already uses it, and adds the result to the used slugs.
 */
export function getUniqueSlug(slugs: Set<string>, slug: string) {
  let unique = slug;
  for (let i = 1; slugs.has(unique); i++) {
    unique = `${slug}-${i}`;
  }
  slugs.add(unique);
  return unique;
}

// The title link of the table of contents targets the page root, so it scrolls
// to the top of the page, above the title.
export const APP_TOP_ID = "top";

/**
 * Returns the ids of the examples heading and of the gallery cards of a page,
 * which the cards are headings under. Each card id comes from the last segment
 * of its preview id, such as `shortcuts` for `tooltip/shortcuts`, and stays
 * clear of the ids of the page headings.
 */
export function getGalleryIds(headings: AppHeading[], examples: AppExample[]) {
  const slugs = new Set([
    APP_TOP_ID,
    ...headings.map((heading) => heading.slug),
  ]);
  const examplesId = getUniqueSlug(slugs, "examples");
  const exampleIds = new Map<string, string>();
  for (const example of examples) {
    const segment = example.previewId.split("/").at(-1) ?? example.previewId;
    exampleIds.set(example.previewId, getUniqueSlug(slugs, segment));
  }
  return { examplesId, exampleIds };
}

/** The sidebar with the site navigation. */
export const APP_NAVIGATION_ID = "app-navigation";
/** The sidebar with the table of contents. See toc.css. */
export const APP_TOC_ID = "app-toc";
