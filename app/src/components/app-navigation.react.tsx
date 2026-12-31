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
  Nav,
  NavDisclosure,
  NavDisclosureButton,
  NavDisclosureContent,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import { ShellSidebarBody } from "@ariakit/ui/components/shell.ariakit.react";
import type { CSSProperties } from "react";
import { useId, useState } from "react";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import type {
  AppLink,
  AppNavigationGroup,
  AppNavigationSection,
} from "#app/lib/app.ts";
import { isCurrentLink } from "#app/lib/app.ts";
import { filledNavIcons, navIcons } from "#app/lib/nav-icons.ts";
import { getDocumentProps } from "#app/lib/paths.ts";
import { recipeCategories } from "#app/lib/recipe-categories.ts";
import type { RecipeCategory } from "#app/lib/recipe-categories.ts";
import { usePathname } from "#app/lib/use-page.react.ts";

/**
 * The look of every navigation link of the site. The current link has no bar,
 * so its surface is two steps from the page, and the hover surface is one.
 */
export const appNavLinkProps = { $selectedPush: 2 } as const;

// An island that stays across pages gets the props of the next page a little
// after the client router shows that page. This returns the path of the page
// that shows while the props are for another page, given the path of the page
// that the props are for.
function useNextPathname(pathname: string) {
  const pagePathname = usePathname();
  if (pagePathname === pathname) return null;
  return pagePathname;
}

// Until the props of the next page come, the links follow the path of that
// page, so the current link changes with the page.
function getPageLinks<T extends AppLink>(
  links: T[],
  nextPathname: string | null,
) {
  if (nextPathname == null) return links;
  return links.map((link) => {
    const current = isCurrentLink(link, nextPathname);
    if (current === link.current) return link;
    return { ...link, current };
  });
}

// The pages of a section that opens in less space than this many rows would
// look as if nothing opened.
const MIN_VISIBLE_ROWS = 4;

// The longest time that the list takes to scroll to a section, in milliseconds.
// The scrollend event can't tell that this scroll ended, because an earlier
// scroll can send it.
const SCROLL_TIMEOUT = 1000;

// The frame that scrolls to the last section that opened out of view.
let scrollFrame = 0;

// Its button and the time, both set when the scroll starts.
let scrollButton: HTMLElement | null = null;
let scrollTime = 0;

/**
 * Brings the pages of a section into view as it opens, given its button. The
 * button is always in view, but its pages can be far above or below it. Call it
 * right before the section opens. With `mustScroll`, the list scrolls to the
 * pages also when there is enough room for them.
 */
function showSectionPages(button: HTMLElement, mustScroll = false) {
  const row = button.closest<HTMLElement>("[data-app-section]");
  const pages = row?.nextElementSibling;
  const box = row?.closest<HTMLElement>("[data-app-navigation-box]");
  if (!row || !pages || !box) return;
  // This section replaces an earlier one that has yet to scroll into view.
  cancelAnimationFrame(scrollFrame);
  scrollButton = null;
  // An earlier section can still open or close, which moves this button. Its
  // transition ends at once, so the boxes below are where they stay.
  box.toggleAttribute("data-app-moves", true);
  const boxRect = box.getBoundingClientRect();
  const boxStyle = getComputedStyle(box);
  const rowRect = row.getBoundingClientRect();
  const rowStyle = getComputedStyle(row);
  // Where the button is while it sticks at the top or at the bottom. In a low
  // window, it doesn't stick at the bottom.
  const start =
    boxRect.top +
    Number.parseFloat(boxStyle.paddingTop) +
    Number.parseFloat(rowStyle.top);
  const end =
    boxRect.bottom -
    Number.parseFloat(boxStyle.paddingBottom) -
    (Number.parseFloat(rowStyle.bottom) || 0);
  // Closed pages have no box, so the place of the button tells where they are.
  const sticksAtStart = box.scrollTop > 0 && rowRect.top - start < 1;
  const space = end - rowRect.bottom;
  const hasRoom = !sticksAtStart && space >= rowRect.height * MIN_VISIBLE_ROWS;
  if (hasRoom && !mustScroll) {
    box.removeAttribute("data-app-moves");
    // The scroll to an earlier section can still run, and would move this one
    // out of view. A smooth scroll to the current place ends it. In Firefox, an
    // instant one does not.
    box.scrollTo({ top: box.scrollTop, behavior: "smooth" });
    return;
  }
  // The section opens at once, out of view, so the list has its full height to
  // scroll in.
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = requestAnimationFrame(() => {
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const distance =
        pages.getBoundingClientRect().top - (start + rowRect.height);
      box.scrollTo({
        // In Safari, scrollBy can miss the place while another scroll runs.
        top: box.scrollTop + distance,
        behavior: reduced ? "instant" : "smooth",
      });
      box.removeAttribute("data-app-moves");
      scrollButton = button;
      scrollTime = performance.now();
    });
  });
}

/**
 * Goes on with the scroll to a section as another one closes, given the button
 * of the one that closes. The pages move as it closes, but a running scroll
 * keeps its old target. Call it right before the section closes.
 */
function updateSectionScroll(button: HTMLElement) {
  const target = scrollButton;
  scrollButton = null;
  if (!target) return;
  if (target === button) return;
  if (performance.now() - scrollTime > SCROLL_TIMEOUT) return;
  showSectionPages(target, true);
}

export interface AppNavigationProps {
  sections: AppNavigationSection[];
  /** The links after the sections, such as the one to the prices. */
  links: AppLink[];
  /**
   * The path of the page that the current links are for.
   */
  pathname: string;
  /**
   * Whether this is the menu of a phone, which scrolls with its sheet.
   * Otherwise, the navigation has a scroll area of its own, where every section
   * stays in view.
   */
  menu?: boolean;
}

/**
 * The pages of the site, with each section in a disclosure. The section of the
 * page starts open, and more than one can be open. Render it inside a labelled
 * navigation landmark, such as a `ShellSidebar` rendered as `nav`.
 */
export function AppNavigation({
  sections: sectionsProp,
  links: linksProp,
  pathname,
  menu = false,
}: AppNavigationProps) {
  const nextPathname = useNextPathname(pathname);
  const sections = getPageLinks(sectionsProp, nextPathname);
  const links = getPageLinks(linksProp, nextPathname);
  const currentLabel = sections.find((section) => section.current)?.label;
  const [openLabels, setOpenLabels] = useState(() => new Set([currentLabel]));
  const setOpen = (label: string | undefined, open: boolean) => {
    setOpenLabels((labels) => {
      const nextLabels = new Set(labels);
      if (open) {
        nextLabels.add(label);
      } else {
        nextLabels.delete(label);
      }
      return nextLabels;
    });
  };
  // The section of the page opens as the page goes to another section. The
  // other ones stay as they are.
  const [lastLabel, setLastLabel] = useState(currentLabel);
  if (currentLabel !== lastLabel) {
    setLastLabel(currentLabel);
    setOpen(currentLabel, true);
  }
  const renderSection = (section: AppNavigationSection, index: number) => {
    const open = openLabels.has(section.label);
    // The place of the button among the buttons and links that stay in view.
    const style = { "--app-row": index } as CSSProperties;
    return (
      <NavList key={section.label}>
        <NavDisclosure
          open={open}
          setOpen={(open) => setOpen(section.label, open)}
          style={style}
        >
          <div data-app-section={open ? "open" : ""}>
            {/* The arrow is in the column of the icons, so every label starts
                at the same edge. */}
            <NavDisclosureButton
              onClick={(event) => {
                if (menu) return;
                if (open) {
                  updateSectionScroll(event.currentTarget);
                } else {
                  showSectionPages(event.currentTarget);
                }
              }}
            >
              {section.label}
            </NavDisclosureButton>
          </div>
          <NavDisclosureContent
            guide={false}
            // The pages line up with the sections.
            body={{ $p: 0, $gap: 0, className: "pt-2" }}
          >
            <AppNavigationGroups
              groups={section.groups}
              pathname={nextPathname}
            />
          </NavDisclosureContent>
          {/* It ends the pages of the open section, so what follows doesn't look
              like one of them. */}
          <div data-app-section-end={open ? "open" : ""}>
            <div>
              <Separator
                aria-hidden
                $line="solid"
                // As strong as the lines of the preview cards.
                $edgeWeight="normal"
                $my={5}
                className="mx-2.5"
              />
            </div>
          </div>
        </NavDisclosure>
      </NavList>
    );
  };
  const navigation = (
    <Nav
      list={false}
      // Astro renders the surrounding sidebar, which is already the navigation
      // landmark, outside this island's React tree, so it can't skip it.
      landmark={false}
      $p="none"
      $gap={0}
      $itemPadding={menu ? 1.5 : 1.25}
      // Smaller than the space around the line after a section.
      $groupGap={2}
      scrollToCurrent={!menu}
      data-app-navigation
    >
      {sections.map(renderSection)}
      <div data-app-section-links>
        <NavList>
          {links.map((link) => (
            <AppNavigationLink key={link.href} link={link} />
          ))}
        </NavList>
      </div>
    </Nav>
  );
  if (menu) return navigation;
  const style = {
    "--app-sections": sections.length,
    "--app-rows": sections.length + links.length,
  } as CSSProperties;
  // The scroll area is in the island, which stays across pages, so it keeps its
  // place.
  return (
    <ShellSidebarBody $scrollbar="hover" data-app-navigation-box style={style}>
      {navigation}
    </ShellSidebarBody>
  );
}

interface AppNavigationGroupsProps {
  groups: AppNavigationGroup[];
  /** The path of the next page, until the links are for that page. */
  pathname: string | null;
}

function AppNavigationGroups({ groups, pathname }: AppNavigationGroupsProps) {
  return groups.flatMap((group) => {
    const links = getPageLinks(group.links, pathname);
    return getLinkCategories(links).map(({ category, links }) => {
      const label = category ? recipeCategories[category] : group.label;
      const list = (
        <NavList key={links[0]?.href}>
          {links.map((link) => (
            <AppNavigationLink key={link.href} link={link} />
          ))}
        </NavList>
      );
      if (!label) return list;
      return (
        <NavGroup key={label}>
          {/* It starts at the edge of the icons. */}
          <NavGroupLabel $px="var(--nav-py)">{label}</NavGroupLabel>
          {list}
        </NavGroup>
      );
    });
  });
}

export interface AppSectionNavigationProps {
  links: AppLink[];
  /**
   * The path of the page that the current links are for.
   */
  pathname: string;
}

/** The links to the site sections in the top bar. */
export function AppSectionNavigation({
  links,
  pathname,
}: AppSectionNavigationProps) {
  const pageLinks = getPageLinks(links, useNextPathname(pathname));
  return (
    <Nav
      $layout="horizontal"
      aria-label="Main"
      $p="none"
      $itemPadding={1.5}
      buttons={false}
    >
      {pageLinks.map((link) => (
        <NavLink
          key={link.href}
          href={link.href}
          aria-current={link.current ? "page" : undefined}
          text={link.label}
          {...appNavLinkProps}
        />
      ))}
    </Nav>
  );
}

interface AppLinkCategory {
  category?: RecipeCategory;
  links: AppLink[];
}

/** Splits the links into runs of adjacent links with the same category. */
function getLinkCategories(links: AppLink[]) {
  const categories: AppLinkCategory[] = [];
  for (const link of links) {
    const last = categories.at(-1);
    if (last && last.category === link.category) {
      last.links.push(link);
      continue;
    }
    categories.push({ category: link.category, links: [link] });
  }
  return categories;
}

interface AppNavigationPlusLabelProps {
  label: string;
  badgeId: string;
}

/** The label of a page whose examples all need Ariakit Plus, with a badge. */
function AppNavigationPlusLabel({
  label,
  badgeId,
}: AppNavigationPlusLabelProps) {
  const lastWordIndex = label.lastIndexOf(" ") + 1;
  return (
    <NavLinkLabel>
      {label.slice(0, lastWordIndex)}
      {/* A long label wraps, and the badge must not be alone on the last line,
          so it stays with the last word. */}
      <span className="inline-flex items-center gap-2">
        {label.slice(lastWordIndex)}
        <PlusBadge id={badgeId} aria-hidden />
      </span>
    </NavLinkLabel>
  );
}

interface AppNavigationLinkProps {
  link: AppLink;
}

function AppNavigationLink({ link }: AppNavigationLinkProps) {
  const baseId = useId();
  const plusId = link.plus ? `${baseId}-plus` : undefined;
  const countId = link.count != null ? `${baseId}-count` : undefined;
  const descriptionIds = [plusId, countId].filter((id) => id != null);
  const FilledIcon = link.current && link.icon && filledNavIcons[link.icon];
  const Icon = FilledIcon || (link.icon && navIcons[link.icon]);
  return (
    <NavLink
      href={link.href}
      aria-current={link.current ? "page" : undefined}
      // The badge and the count describe the link, so they stay out of its
      // name, which is the page title. A hidden element still describes the
      // link.
      aria-describedby={descriptionIds.join(" ") || undefined}
      {...appNavLinkProps}
      // The pages of Ariakit Plus have a document of their own.
      {...getDocumentProps(link.href)}
    >
      {Icon && (
        <NavSlot>
          <Icon />
        </NavSlot>
      )}
      {plusId ? (
        <AppNavigationPlusLabel label={link.label} badgeId={plusId} />
      ) : (
        <NavLinkLabel>{link.label}</NavLinkLabel>
      )}
      {countId && (
        // A text slot ends where the text of the other rows ends. The count is
        // smaller than the label, so it's centered in the row.
        <NavSlot
          $kind="text"
          $ink={50}
          id={countId}
          aria-hidden
          className="self-center text-sm tabular-nums"
        >
          {link.count}
          <span className="sr-only">
            {link.count === 1 ? " example" : " examples"}
          </span>
        </NavSlot>
      )}
    </NavLink>
  );
}
