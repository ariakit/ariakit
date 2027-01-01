/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";
import type { AppLink, AppNavigationSection } from "./app.ts";
import { isCurrentLink } from "./app.ts";
import { getCachedCollection } from "./collection-cache.ts";
import { compareNavigationOrder, getGuideDetail } from "./content.ts";
import { getEntryExamples } from "./gallery.ts";
import { CLI_GUIDE_TITLE } from "./install.ts";
import { CLI_GUIDE_PATH } from "./paths.ts";
import { STYLE_GROUPS, STYLES_PATH, getStylePages } from "./styles.ts";

// The sections whose pages come from a collection with frameworks.
type EntrySection = "components" | "recipes";

// The site navigation lists React pages only. Solid pages still build, but they
// are not part of the navigation yet.
const navigationFramework = "react";

const entryLabels = { components: "Components", recipes: "Recipes" };

function getEntryHref(type: EntrySection, id: string) {
  return `/${navigationFramework}/${type}/${id}/`;
}

function isAbstractEntry(entry: CollectionEntry<EntrySection>) {
  return entry.collection === "components" && entry.data.abstract;
}

async function getEntryLinks(type: EntrySection, abstract = false) {
  const recipes = await getCachedCollection("recipes");
  const entries = await getCollection(type, (entry) => {
    if (isAbstractEntry(entry) !== abstract) return false;
    return entry.data.frameworks.includes(navigationFramework);
  });
  // Links of the same category stay together, so the navigation shows them
  // under one heading, in the order of the categories.
  const sortedEntries = entries.toSorted((a, b) =>
    compareNavigationOrder(a.data, b.data),
  );
  return Promise.all(
    sortedEntries.map(async (entry): Promise<AppLink> => {
      const examples = await getEntryExamples({
        entry,
        framework: navigationFramework,
        recipes,
      });
      const recipe = entry.collection === "recipes" ? entry.data : undefined;
      return {
        href: getEntryHref(type, entry.id),
        label: entry.data.title,
        icon: entry.data.icon,
        current: false,
        category: recipe?.category,
        // The example of a component page isn't in a gallery, so the page of a
        // component without recipes has none to count.
        count: examples.length || undefined,
        plus: recipe?.plus,
      };
    }),
  );
}

// Its page comes from the data that agents read as Markdown, and not from the
// collection of guides.
const cliGuideLink: AppLink = {
  href: CLI_GUIDE_PATH,
  label: CLI_GUIDE_TITLE,
  icon: "square-terminal",
  current: false,
};

async function getGuideLinks(type: EntrySection) {
  const entries = await getCollection("guides");
  const links = entries.map(getGuideDetail).flatMap((guide): AppLink[] => {
    if (guide.type !== type) return [];
    if (guide.framework && guide.framework !== navigationFramework) return [];
    const { title, icon } = guide.data;
    return [{ href: guide.path, label: title, icon, current: false }];
  });
  return type === "components" ? [...links, cliGuideLink] : links;
}

async function getEntryNavigation(type: EntrySection) {
  const [links, abstractLinks, guides] = await Promise.all([
    getEntryLinks(type),
    getEntryLinks(type, true),
    getGuideLinks(type),
  ]);
  return {
    label: entryLabels[type],
    currentPath: `/${navigationFramework}/${type}/`,
    groups: [
      { links },
      // Only components have these, and a group without links doesn't show.
      { label: "Abstract components", links: abstractLinks },
      { label: "Guides", links: guides },
    ],
  };
}

// The Styles section documents @ariakit/tailwind, which has no framework, so
// its pages sit under one path for all frameworks. It lists its groups in
// order, guides first.
async function getStyleNavigation() {
  const pages = getStylePages(await getCollection("styles"));
  const groups = STYLE_GROUPS.map(({ id, label }) => {
    const links = pages.flatMap((page): AppLink[] => {
      if (page.group !== id) return [];
      const { title, icon } = page.entry.data;
      return [{ href: page.path, label: title, icon, current: false }];
    });
    return { label, links };
  });
  return {
    label: "Styles",
    currentPath: STYLES_PATH,
    groups,
  };
}

/**
 * Returns the sections of the site with their pages, for a page at the given
 * path. A section links to its first page, and is current on every page under
 * its path.
 */
export async function getAppNavigation(pathname: string) {
  const sections = await Promise.all([
    getEntryNavigation("components"),
    getStyleNavigation(),
    getEntryNavigation("recipes"),
  ]);
  return sections.flatMap(({ groups, ...section }): AppNavigationSection[] => {
    const filledGroups = groups.filter((group) => group.links.length > 0);
    const [first] = filledGroups.flatMap((group) => group.links);
    if (!first) return [];
    const current = isCurrentLink({ ...section, href: first.href }, pathname);
    return [
      {
        ...section,
        href: first.href,
        current,
        groups: filledGroups.map((group) => ({
          ...group,
          links: group.links.map((link) => {
            return { ...link, current: isCurrentLink(link, pathname) };
          }),
        })),
      },
    ];
  });
}
