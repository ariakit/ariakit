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
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  Toc,
  TocItem,
  TocLabel,
  TocLink,
  TocList,
} from "@ariakit/ui/components/toc.ariakit.react";
import { Component, Frame, Type } from "lucide-react";
import type { PointerEvent } from "react";
import { Fragment, useId, useMemo } from "react";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import type { AppHeading, AppTocData } from "#app/lib/app.ts";
import { APP_TOC_DATA_ID, APP_TOP_ID, isAppTocData } from "#app/lib/app.ts";
import { usePageData } from "#app/lib/use-page.react.ts";

interface AppTocEntry extends AppHeading {
  children: AppTocEntry[];
}

// Nests each heading under the closest earlier heading of a lower depth.
function getEntries({ title, headings }: AppTocData) {
  const entries: AppTocEntry[] = [];
  const parents: AppTocEntry[] = [];
  // The page is the root of the tree.
  const root = title ? [{ slug: APP_TOP_ID, text: title, depth: 1 }] : [];
  for (const heading of [...root, ...headings]) {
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

// Whether the entry is the heading of the gallery, which holds the examples.
function isGalleryEntry(entry: AppTocEntry) {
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

// The icon of the layer that a row stands for in a design tool: the page is a
// frame, the examples are a component, and a heading is a text.
function getEntryIcon(entry: AppTocEntry) {
  if (entry.slug === APP_TOP_ID) return Frame;
  if (isGalleryEntry(entry)) return Component;
  return Type;
}

// Shows the whole text of a label that its row cuts off. A title that repeats
// the text of every link would make some screen readers read it twice.
function showCutOffText({ currentTarget }: PointerEvent<HTMLElement>) {
  const cutOff = currentTarget.scrollWidth > currentTarget.clientWidth;
  currentTarget.title = cutOff ? (currentTarget.textContent ?? "") : "";
}

interface EntriesProps {
  entries: AppTocEntry[];
}

function Entries({ entries }: EntriesProps) {
  const baseId = useId();
  return entries.map((entry) => {
    const Icon = getEntryIcon(entry);
    const gallery = isGalleryEntry(entry);
    const link = (
      <TocLink
        href={`#${entry.slug}`}
        aria-describedby={entry.plus ? `${baseId}-${entry.slug}` : undefined}
      >
        {/* The name of an example starts with the number that shows, such as
            "02 Keyboard Shortcuts", so speech input can say it, and an example
            named after its page has a name of its own. */}
        <NavSlot aria-hidden={!entry.number} $ink={60}>
          {entry.number ? (
            <span className="font-mono text-[0.625rem]">{entry.number}</span>
          ) : (
            <Icon />
          )}
        </NavSlot>{" "}
        <NavLinkLabel $truncate onPointerEnter={showCutOffText}>
          {entry.text}
        </NavLinkLabel>
        {entry.plus && (
          // It describes the link, so it stays out of the name.
          <NavSlot aria-hidden $kind="box" id={`${baseId}-${entry.slug}`}>
            <PlusBadge />
          </NavSlot>
        )}
        {gallery && !entry.plus && (
          <NavSlot aria-hidden $kind="text" $ink={50}>
            {entry.children.length}
          </NavSlot>
        )}
      </TocLink>
    );
    if (!entry.children.length) {
      return <Fragment key={entry.slug}>{link}</Fragment>;
    }
    return (
      <TocItem key={entry.slug}>
        {link}
        <TocList ordered={gallery}>
          <Entries entries={entry.children} />
        </TocList>
      </TocItem>
    );
  });
}

export interface AppTocProps extends AppTocData {}

/**
 * The table of contents of a site page, as the layers of a design tool: the
 * page holds its examples and its headings. Render it inside a navigation
 * landmark named "On this page", such as a `ShellSidebar` rendered as `nav`.
 * The landmark renders outside this island, so the table of contents skips its
 * own. It stays across pages, where it lists the headings in the page element
 * with the id `APP_TOC_DATA_ID`. The ruler beside it shows the sections on
 * screen in place of its bar. See rulers.css.
 */
export function AppToc(props: AppTocProps) {
  const data = usePageData(APP_TOC_DATA_ID, isAppTocData) ?? props;
  const { title, headings } = data;
  const entries = useMemo(
    () => getEntries({ title, headings }),
    [title, headings],
  );
  return (
    <Toc
      landmark={false}
      label={<TocLabel>On this page</TocLabel>}
      $guide="tree"
      $gap={0}
      $itemPadding={1}
      $cover
      bar={false}
    >
      <Entries entries={entries} />
    </Toc>
  );
}
