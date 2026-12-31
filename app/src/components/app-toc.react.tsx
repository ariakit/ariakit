/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { NavLinkLabel } from "@ariakit/ui/components/nav.ariakit.react";
import {
  Toc,
  TocItem,
  TocLabel,
  TocLink,
  TocList,
} from "@ariakit/ui/components/toc.ariakit.react";
import { Fragment, useId, useMemo, useRef } from "react";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import type { AppTocData } from "#app/lib/app.ts";
import { APP_TOC_DATA_ID, isAppTocData } from "#app/lib/app.ts";
import type { AppTocEntry } from "#app/lib/toc-entries.ts";
import {
  getTocEntries,
  getTocRailLines,
  isGalleryEntry,
} from "#app/lib/toc-entries.ts";
import { useTocLines } from "#app/lib/toc-lines.react.ts";
import { usePageData } from "#app/lib/use-page.react.ts";

interface EntriesProps {
  entries: AppTocEntry[];
  level?: number;
}

function Entries({ entries, level = 0 }: EntriesProps) {
  const baseId = useId();
  return entries.map((entry) => {
    const link = (
      <TocLink
        href={`#${entry.slug}`}
        aria-describedby={entry.plus ? `${baseId}-${entry.slug}` : undefined}
        data-app-toc-link
        data-level={level}
        // The line of the row shows its state, so the row has no surface.
        $selectedPush={false}
        $ink={100}
        $hoverOffset={false}
      >
        <span aria-hidden data-app-toc-line data-app-toc-amount />
        {/* The name of an example starts with the number of its card, such as
            "02 Keyboard Shortcuts", so speech input can say it, and an example
            named after its page has a name of its own. */}
        {entry.number && <span data-app-toc-number>{entry.number} </span>}
        <NavLinkLabel data-app-toc-amount>{entry.text}</NavLinkLabel>
        {entry.plus && (
          // It describes the link, so it stays out of the name.
          <span
            aria-hidden
            id={`${baseId}-${entry.slug}`}
            // The badge must not make its row taller than the others.
            className="-my-1"
          >
            <PlusBadge />
          </span>
        )}
      </TocLink>
    );
    if (!entry.children.length) {
      return <Fragment key={entry.slug}>{link}</Fragment>;
    }
    return (
      <TocItem key={entry.slug}>
        {link}
        <TocList render={isGalleryEntry(entry) ? <ol /> : undefined}>
          <Entries entries={entry.children} level={level + 1} />
        </TocList>
      </TocItem>
    );
  });
}

export interface AppTocProps extends AppTocData {
  /** Whether it's in the sheet of a phone, where its rows are for a finger. */
  sheet?: boolean;
}

/**
 * The table of contents of a site page. Each row starts with a line, whose
 * length comes from the level of its heading and from how much its section is
 * the one being read. A window without room for it shows only the lines, until
 * the person points at them. See toc.css. Render it inside a navigation
 * landmark named "On this page", such as a `ShellSidebar` rendered as `nav`.
 * The landmark renders outside this island, so the table of contents skips its
 * own. It stays across pages, where it lists the headings in the page element
 * with the id `APP_TOC_DATA_ID`.
 */
export function AppToc({ sheet, ...props }: AppTocProps) {
  const data = usePageData(APP_TOC_DATA_ID, isAppTocData) ?? props;
  const { title, headings } = data;
  const entries = useMemo(
    () => getTocEntries({ title, headings }),
    [title, headings],
  );
  const ref = useRef<HTMLDivElement>(null);
  useTocLines({ ref, entries });
  const contents = (
    <Toc
      ref={ref}
      landmark={false}
      label={<TocLabel>On this page</TocLabel>}
      data-app-toc-rows={sheet ? "sheet" : ""}
      $guide={false}
      $gap={0}
      $size={sheet ? "lg" : "sm"}
      // The rows set their own space. See toc.css.
      $itemPadding={0}
      $indent={0}
      $cover
      bar={false}
    >
      <Entries entries={entries} />
    </Toc>
  );
  if (sheet) return contents;
  return (
    <>
      {/*
       * The lines of the rows alone, where the window has no room for the rest.
       */}
      <div aria-hidden data-app-toc-rail>
        {getTocRailLines(entries).map(({ slug, level }) => (
          <span key={slug} data-level={level} data-app-toc-amount />
        ))}
      </div>
      {contents}
    </>
  );
}
