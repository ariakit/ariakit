/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { getGuideDetail } from "#app/lib/content.ts";
import { CLI_GUIDE_DESCRIPTION, CLI_GUIDE_TITLE } from "#app/lib/install.ts";
import { getOGImageItemKey, getOGImagePath } from "#app/lib/og-image.ts";
import { CLI_GUIDE_PATH } from "#app/lib/paths.ts";
import { sitePages } from "#app/lib/site-pages.ts";
import { getStylePages } from "#app/lib/styles.ts";

const types = ["pages", "recipes", "components", "styles"] as const;

export interface OGImageItem {
  /**
   * What the image shows:
   *
   * - `home`: an example of each of a few recipes.
   * - `recipe`: the first examples of the recipe.
   * - `component`: the example of the component page and its code.
   * - `plus`: the headline of the page about Ariakit Plus.
   * - `text`: the title and the description of the page.
   */
  look: "home" | "recipe" | "component" | "plus" | "text";
  type: (typeof types)[number];
  path: string;
  imagePath: string;
  id?: string;
  title?: string;
  description?: string;
  framework?: Framework;
}

export interface GetOGImageItemParams {
  id?: OGImageItem["id"];
  type?: OGImageItem["type"];
  framework?: OGImageItem["framework"];
}

let ogImageItemsPromise: Promise<OGImageItem[]> | undefined;
let ogImageItemMapPromise: Promise<Map<string, OGImageItem>> | undefined;

async function getOGImageItemMap(): Promise<Map<string, OGImageItem>> {
  ogImageItemMapPromise ??= getOGImageItems().then((items) => {
    const itemMap = new Map<string, OGImageItem>();
    for (const item of items) {
      const key = getOGImageItemKey(item);
      if (itemMap.has(key)) continue;
      itemMap.set(key, item);
    }
    return itemMap;
  });
  return ogImageItemMapPromise;
}

export async function getOGImageItem({
  type = "pages",
  framework,
  id,
}: GetOGImageItemParams) {
  const itemMap = await getOGImageItemMap();
  return itemMap.get(getOGImageItemKey({ type, framework, id }));
}

async function computeOGImageItems(): Promise<OGImageItem[]> {
  const components = await getCollection("components");
  const recipes = await getCollection("recipes");
  const entries = [...components, ...recipes];
  const items = entries.flatMap((entry) => {
    const type = entry.collection;
    const frameworks = entry.data.frameworks;
    const path = `/${type}/${entry.id}`;
    return frameworks.map((framework) => {
      return {
        look: type === "recipes" ? "recipe" : "component",
        path: `/${framework}${path}`,
        imagePath: getOGImagePath(`${framework}${path}`),
        type,
        framework,
        id: entry.id,
        title: entry.data.title,
      } as const;
    });
  });

  const guides = await getCollection("guides");
  const guidePages = guides.map((guide) => {
    const { type, data, framework, id, path } = getGuideDetail(guide);
    return {
      look: "text",
      path,
      type,
      imagePath: getOGImagePath(path),
      title: data.title,
      description: data.description,
      framework,
      id,
    } as const;
  });

  const styles = await getCollection("styles");
  const stylePages = getStylePages(styles).map(({ entry, path }) => {
    return {
      look: "text",
      path,
      type: "styles",
      imagePath: getOGImagePath(path),
      title: entry.data.title,
      description: entry.data.description,
      id: entry.id,
    } as const;
  });

  const genericPages = [
    {
      look: "home",
      path: "/",
      imagePath: getOGImagePath("/default"),
      type: "pages",
    },
    {
      // The image shows the headline of the page, and not its title.
      look: "plus",
      path: sitePages.plus.pagePath,
      imagePath: getOGImagePath(sitePages.plus.pagePath),
      type: "pages",
    },
    ...[sitePages.license, sitePages.pricing].map(
      ({ pagePath, title, description }) => {
        return {
          look: "text",
          path: pagePath,
          imagePath: getOGImagePath(pagePath),
          type: "pages",
          title,
          description,
        } as const;
      },
    ),
    {
      look: "text",
      path: CLI_GUIDE_PATH,
      imagePath: getOGImagePath(CLI_GUIDE_PATH),
      type: "pages",
      title: CLI_GUIDE_TITLE,
      description: CLI_GUIDE_DESCRIPTION,
    },
    {
      look: "text",
      path: "/changelog",
      imagePath: getOGImagePath("/changelog"),
      type: "pages",
      title: "Changelog",
    },
  ] satisfies OGImageItem[];

  return [...items, ...guidePages, ...stylePages, ...genericPages];
}

export function getOGImageItems(): Promise<OGImageItem[]> {
  ogImageItemsPromise ??= computeOGImageItems();
  return ogImageItemsPromise;
}

export const GET: APIRoute = async () => {
  if (import.meta.env.PROD) {
    return Response.json([]);
  }
  return Response.json(await getOGImageItems());
};
