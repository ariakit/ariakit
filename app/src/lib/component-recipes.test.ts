/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseFrontmatter } from "@astrojs/markdown-remark";
import { z } from "astro/zod";
import { expect, test } from "vitest";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { previewConfig } from "./preview-config.ts";
import { resolvePreviewRoots } from "./preview-discovery.ts";
import { readGalleryFields } from "./remark-gallery.ts";

const srcDir = join(import.meta.dirname, "..");
const gallerySchema = z.object({ examples: z.array(z.string()) });
const roots = resolvePreviewRoots({ ...previewConfig, srcDir });

/** Returns the ids of the examples in the frontmatter of each page. */
function getListedExamples() {
  const pagesDir = join(srcDir, "docs/components");
  const pages = readdirSync(pagesDir).flatMap((id) => {
    const file = join(pagesDir, id, "index.mdx");
    if (!existsSync(file)) return [];
    const { frontmatter } = parseFrontmatter(readFileSync(file, "utf8"));
    const examples: string[] = frontmatter.examples ?? [];
    return examples.length ? [[id, examples] as const] : [];
  });
  return new Map(pages);
}

// The page leaves out an example that it doesn't find, because a checkout
// without the private folder doesn't have all of them.
test("each example that a component page lists is on a recipe page", async ({
  skip,
}) => {
  const [hasNoPlus, reason] = withoutPlus;
  skip(hasNoPlus, reason);
  const pages = getListedExamples();
  expect(pages.size).toBeGreaterThan(0);
  const examples = new Set<string>();
  for (const id of readdirSync(join(srcDir, "recipes"))) {
    const file = join(srcDir, "recipes", id, "gallery.mdx");
    if (!existsSync(file)) continue;
    const content = readFileSync(file, "utf8");
    const options = { roots, srcDir, hasPlus: true };
    const fields = await readGalleryFields(content, file, options);
    for (const example of gallerySchema.parse(fields).examples) {
      examples.add(example);
    }
  }
  for (const [page, listed] of pages) {
    const missing = listed.filter((example) => !examples.has(example));
    expect(missing, `in docs/components/${page}/index.mdx`).toEqual([]);
    expect(new Set(listed).size, `${page} lists an example twice`).toBe(
      listed.length,
    );
  }
});
