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
  NavDisclosureGroup,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { useId, useState } from "react";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import type { AppLink, AppNavigationGroup } from "#app/lib/app.ts";
import { APP_SECTION_NAVIGATION_ID, isCurrentLink } from "#app/lib/app.ts";
import { recipeCategories } from "#app/lib/recipe-categories.ts";
import type { RecipeCategory } from "#app/lib/recipe-categories.ts";
import { recipeIcons } from "#app/lib/recipe-icons.ts";
import { usePathname } from "#app/lib/use-page.react.ts";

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
// page, so the current link changes with the page, and the active part of the
// ruler beside it. See rulers.css.
function getPageLinks(links: AppLink[], nextPathname: string | null) {
  if (nextPathname == null) return links;
  return links.map((link) => {
    const current = isCurrentLink(link, nextPathname);
    if (current === link.current) return link;
    return { ...link, current };
  });
}

export interface AppNavigationProps {
  groups: AppNavigationGroup[];
  /**
   * The path of the page that the current links of the groups are for.
   */
  pathname: string;
  /**
   * Links listed before the groups, such as the site sections. They are current
   * only as their `current` says.
   */
  links?: AppLink[];
  /**
   * Whether each group shows in a disclosure. When `false`, all groups show
   * their links under their labels. Defaults to `true`.
   */
  collapsible?: boolean;
  /**
   * Whether the navigation fills the height of its flex column container. The
   * open group then takes the space that the closed groups leave, and scrolls
   * its links when they need more space. Use it only with collapsible groups.
   */
  fill?: boolean;
  /**
   * Whether the list scrolls to the link of the page. Defaults to `true`.
   */
  scrollToCurrent?: boolean;
}

/**
 * The site's navigation links, with each group in a disclosure by default. Only
 * one group opens at a time, starting with the group of the current page.
 * Render it inside a labelled navigation landmark, such as a `ShellSidebar`
 * rendered as `nav`.
 */
export function AppNavigation({
  groups: groupsProp,
  pathname,
  links,
  collapsible = true,
  fill,
  scrollToCurrent,
}: AppNavigationProps) {
  const nextPathname = useNextPathname(pathname);
  const groups = groupsProp.map((group) => {
    return { ...group, links: getPageLinks(group.links, nextPathname) };
  });
  const currentGroup = groups.find((group) =>
    group.links.some((link) => link.current),
  );
  const currentLabel = currentGroup?.label;
  const [openLabel, setOpenLabel] = useState(currentLabel ?? groups[0]?.label);
  // The navigation stays across pages. The group of the next page opens when it
  // differs from the group of the last page.
  const [lastCurrentLabel, setLastCurrentLabel] = useState(currentLabel);
  if (currentLabel !== lastCurrentLabel) {
    setLastCurrentLabel(currentLabel);
    setOpenLabel(currentLabel ?? groups[0]?.label);
  }
  return (
    <Nav
      list={false}
      // Astro renders the surrounding sidebar, which is already the navigation
      // landmark, outside this island's React tree, so it can't skip it.
      landmark={false}
      // Span the sidebar body padding, so the groups meet the sidebar edges.
      $cover
      $fill={fill}
      scrollToCurrent={scrollToCurrent}
    >
      {!!links?.length && (
        <NavList>
          {links.map((link) => (
            <AppNavigationLink key={link.href} link={link} />
          ))}
        </NavList>
      )}
      {!collapsible &&
        groups.map((group) => (
          <NavGroup key={group.label}>
            <NavGroupLabel>{group.label}</NavGroupLabel>
            <AppNavigationLinks links={group.links} />
          </NavGroup>
        ))}
      {collapsible && groups.length > 0 && (
        <NavDisclosureGroup $fill={fill}>
          {groups.map((group) => (
            <NavDisclosure
              key={group.label}
              open={group.label === openLabel}
              setOpen={(open) => setOpenLabel(open ? group.label : undefined)}
              $split
              button={{ children: group.label, indicator: "chevron-down-end" }}
              content={{
                guide: false,
                body: { $darken: 0.25 },
              }}
            >
              <AppNavigationLinks links={group.links} />
            </NavDisclosure>
          ))}
        </NavDisclosureGroup>
      )}
    </Nav>
  );
}

export interface AppSectionNavigationProps {
  links: AppLink[];
  /**
   * The path of the page that the current links are for.
   */
  pathname: string;
}

/**
 * The links to the site sections in the header. The top ruler shows the current
 * one. See rulers.css.
 */
export function AppSectionNavigation({
  links,
  pathname,
}: AppSectionNavigationProps) {
  const pageLinks = getPageLinks(links, useNextPathname(pathname));
  return (
    <Nav
      id={APP_SECTION_NAVIGATION_ID}
      $layout="horizontal"
      aria-label="Main"
      $p="none"
      buttons={false}
    >
      {pageLinks.map((link) => (
        <NavLink
          key={link.href}
          href={link.href}
          aria-current={link.current ? "page" : undefined}
          text={link.label}
        />
      ))}
    </Nav>
  );
}

interface AppNavigationLinksProps {
  links: AppLink[];
}

/**
 * Renders the links of a navigation group. Adjacent links with the same
 * category show in a nav group under the category label.
 */
function AppNavigationLinks({ links }: AppNavigationLinksProps) {
  const categories = getLinkCategories(links);
  return categories.map(({ category, links }) => {
    const list = (
      <NavList key={links[0]?.href}>
        {links.map((link) => (
          <AppNavigationLink key={link.href} link={link} />
        ))}
      </NavList>
    );
    if (!category) {
      return list;
    }
    return (
      <NavGroup key={category}>
        <NavGroupLabel>{recipeCategories[category]}</NavGroupLabel>
        {list}
      </NavGroup>
    );
  });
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

interface AppNavigationLinkProps {
  link: AppLink;
}

function AppNavigationLink({ link }: AppNavigationLinkProps) {
  const endId = useId();
  const Icon = link.icon ? recipeIcons[link.icon] : undefined;
  return (
    <NavLink
      href={link.href}
      aria-current={link.current ? "page" : undefined}
      aria-describedby={link.plus || link.count != null ? endId : undefined}
    >
      {Icon && (
        <NavSlot>
          <Icon />
        </NavSlot>
      )}
      <NavLinkLabel>{link.label}</NavLinkLabel>
      {/* The end of the link describes it, so it stays out of the name, which is
          the page title. A hidden element still describes the link. */}
      {link.plus ? (
        <NavSlot $kind="box" id={endId} aria-hidden>
          <PlusBadge />
        </NavSlot>
      ) : (
        link.count != null && (
          // A text slot keeps the count at the end of the first line.
          <NavSlot $kind="text" $ink={50} id={endId} aria-hidden>
            {link.count}
            <span className="sr-only">
              {link.count === 1 ? " example" : " examples"}
            </span>
          </NavSlot>
        )
      )}
    </NavLink>
  );
}
