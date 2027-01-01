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
import { getEntry, render } from "astro:content";
import type { AppLinkExample } from "./app.ts";
import { getGalleryIds } from "./app.ts";
import { getGalleryExamples } from "./gallery.ts";
import type { Framework } from "./schemas.ts";

export interface RecipeExample extends AppLinkExample {
  /** The id of the preview, such as `checkbox/select-all`. */
  previewId: string;
  plus?: boolean;
}

/** Returns the examples of a recipe, in page order. */
async function getRecipeExamples(
  recipe: CollectionEntry<"recipes">,
  framework: Framework,
) {
  const gallery = await getEntry("galleries", `recipes/${recipe.id}`);
  const examples = await getGalleryExamples(gallery?.data, framework);
  // The layout of the recipe page picks the same ids. See _layout.astro.
  const { headings } = await render(recipe);
  const { exampleIds } = getGalleryIds(headings, examples);
  return examples.map(({ previewId, title, fullscreen, plus }) => {
    const hash = exampleIds.get(previewId);
    return {
      previewId,
      title,
      href: `/${framework}/recipes/${recipe.id}/#${hash}`,
      previewHref: `/${framework}/previews/${previewId}/`,
      fullscreen,
      plus,
    } satisfies RecipeExample;
  });
}

export interface GetComponentExamplesParams {
  component: CollectionEntry<"components">;
  recipe: CollectionEntry<"recipes">;
  framework: Framework;
}

/**
 * Returns the examples that the page of a component lists in its frontmatter,
 * which can be in any recipe. Without a list, it returns the ones of the recipe
 * of the component in page order, without the first one, which is like the
 * example of the component page.
 */
export async function getComponentExamples({
  component,
  recipe,
  framework,
}: GetComponentExamplesParams): Promise<RecipeExample[]> {
  const ids = component.data.examples.map((example) => example.id);
  if (!ids.length) {
    const [first, ...examples] = await getRecipeExamples(recipe, framework);
    if (examples.length) return examples;
    return first ? [first] : [];
  }
  // The first segment is the recipe, such as `table` in `table/row-selection`.
  const recipeIds = new Set(ids.map((id) => id.replace(/\/.*/, "")));
  const galleries = await Promise.all(
    Array.from(recipeIds, async (id) => {
      const entry = await getEntry("recipes", id);
      return entry ? getRecipeExamples(entry, framework) : [];
    }),
  );
  const examples = galleries.flat();
  // A checkout without the private folder has no examples with Ariakit Plus, so
  // a missing one isn't an error here. See component-recipes.test.ts.
  return ids.flatMap(
    (id) => examples.find((example) => example.previewId === id) ?? [],
  );
}
