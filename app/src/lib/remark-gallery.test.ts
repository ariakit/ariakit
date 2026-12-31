/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { join } from "node:path";
import { unified } from "@astrojs/markdown-remark";
import { expect, test } from "vitest";
import { previewConfig } from "./preview-config.ts";
import { resolvePreviewRoots } from "./preview-discovery.ts";
import { readGalleryFields, remarkGalleryExamples } from "./remark-gallery.ts";

const srcDir = join(import.meta.dirname, "..");
const roots = resolvePreviewRoots({ ...previewConfig, srcDir });
const tooltipGallery = join(srcDir, "recipes/tooltip/gallery.mdx");

// Compiles the MDX through the processor that the app uses for content.
async function compile(
  content: string,
  filePath = tooltipGallery,
  hasPlus = true,
) {
  const processor = unified({
    remarkPlugins: [[remarkGalleryExamples, { roots, srcDir, hasPlus }]],
  });
  const renderer = await processor.createMdxRenderer?.({}, { optimize: false });
  if (!renderer) throw new Error("The processor renders no MDX");
  const { code } = await renderer.process(content, filePath, {});
  return code;
}

// The compiled code prints the frontmatter object over several lines.
function getFrontmatter(code: string) {
  const json = code.match(/export const frontmatter = ([\s\S]+?);\n/)?.[1];
  if (!json) throw new Error("The compiled MDX exports no frontmatter");
  return JSON.parse(json);
}

test("lists the previews of the gallery cards in page order", async () => {
  const code = await compile(`
import PreviewCard from "#app/components/preview-card.astro";
import PreviewGrid from "#app/components/preview-grid.astro";
import { source as s0 } from "./preview.astro";
import P1, { source as s1 } from "./shortcuts/preview.astro";
import { source as s2 } from "#app/recipes/combobox-group/preview.astro";
import s3 from "nextjs/pages/tabs/nextjs?source";

<PreviewGrid>
  <PreviewCard source={s1}>
    <P1 />
  </PreviewCard>
  <PreviewCard source={s0} />
  <PreviewCard source={s2} />
  <PreviewCard source={s3} />
</PreviewGrid>
`);
  const examples = [
    "tooltip/shortcuts",
    "tooltip",
    "combobox-group",
    "tabs/nextjs",
  ];
  expect(getFrontmatter(code)).toEqual({
    examples,
    tileExamples: examples,
    wideExamples: [],
  });
  expect(code.match(/gallery: true/g)).toHaveLength(4);
  expect(code.match(/tile: true/g)).toHaveLength(4);
});

test("lists the tiles of a grid and the cards that take a whole row", async () => {
  const code = await compile(`
import PreviewCard from "#app/components/preview-card.astro";
import PreviewGrid from "#app/components/preview-grid.astro";
import { source as s0 } from "./preview.astro";
import { source as s1 } from "./shortcuts/preview.astro";
import { source as s2 } from "#app/recipes/combobox-group/preview.astro";

<PreviewCard source={s0} />

<PreviewGrid>
  <PreviewCard source={s1} class="col-span-full" />
  <PreviewCard source={s2} />
</PreviewGrid>
`);
  expect(getFrontmatter(code)).toEqual({
    examples: ["tooltip", "tooltip/shortcuts", "combobox-group"],
    tileExamples: ["tooltip/shortcuts", "combobox-group"],
    wideExamples: ["tooltip/shortcuts"],
  });
  expect(code.match(/gallery: true/g)).toHaveLength(3);
  expect(code.match(/tile: true/g)).toHaveLength(2);
});

const plusGallery = `
import PreviewCard from "#app/components/preview-card.astro";
import PreviewGrid from "#app/components/preview-grid.astro";
import { source as s0 } from "./preview.astro";
import P1, { source as s1 } from "../../plus/recipes/tooltip/steps/preview.astro";
import { source as s2 } from "#app/plus/recipes/tooltip/wide/preview.astro";

<PreviewCard source={s2} class="col-span-full" />

<PreviewGrid>
  <PreviewCard source={s0} />
  <PreviewCard source={s1}>
    <P1 />
  </PreviewCard>
</PreviewGrid>
`;

test("lists the examples of the Plus folder with their recipe", async () => {
  const code = await compile(plusGallery);
  expect(getFrontmatter(code)).toEqual({
    examples: ["tooltip/wide", "tooltip", "tooltip/steps"],
    tileExamples: ["tooltip", "tooltip/steps"],
    wideExamples: ["tooltip/wide"],
  });
});

test("leaves out the examples of the Plus folder without access", async () => {
  const code = await compile(plusGallery, tooltipGallery, false);
  expect(getFrontmatter(code)).toEqual({
    examples: ["tooltip"],
    tileExamples: ["tooltip"],
    wideExamples: [],
  });
  // Without the imports too, because nothing can resolve them.
  expect(code).not.toContain("plus/");
  expect(code).not.toContain("P1");
  expect(code.match(/gallery: true/g)).toHaveLength(1);
});

test("reads galleries with Windows paths", async () => {
  const code = await compile(
    `
import PreviewCard from "#app/components/preview-card.astro";
import s0 from "nextjs/pages/tabs/nextjs?source";

<PreviewCard source={s0} />
`,
    "C:\\ariakit\\app\\src\\recipes\\tabs\\gallery.mdx",
  );
  expect(getFrontmatter(code)).toEqual({
    examples: ["tabs/nextjs"],
    tileExamples: [],
    wideExamples: [],
  });
});

test("fails on a card without a source import", async () => {
  await expect(
    compile(`
import PreviewCard from "#app/components/preview-card.astro";
import { source as react } from "./react/preview.astro";

<PreviewCard source={{ react }} />
`),
  ).rejects.toThrow(/A gallery card needs a source import/);
});

test("leaves cards outside galleries alone", async () => {
  const code = await compile(
    `
import PreviewCard from "#app/components/preview-card.astro";
import { source as s0 } from "#app/recipes/combobox-group/preview.astro";

<PreviewCard source={s0} />
`,
    join(srcDir, "guides/ariakit-react/1-getting-started.mdx"),
  );
  expect(getFrontmatter(code)).toEqual({});
  expect(code).not.toMatch(/gallery: true/);
});

test("fails on a card whose preview it cannot find", async () => {
  await expect(
    compile(`
import PreviewCard from "#app/components/preview-card.astro";
import source from "some-package";

<PreviewCard source={source} />
`),
  ).rejects.toThrow(/Cannot find the preview of source/);
});

test("reads the examples of a gallery without its cards", async () => {
  const content = `
import PreviewCard from "#app/components/preview-card.astro";
import { source as s0 } from "./preview.astro";
import { source as s1 } from "#app/plus/recipes/tooltip/wide/preview.astro";

<PreviewCard source={s0} />
<PreviewCard source={s1} />
`;
  const read = (hasPlus: boolean) =>
    readGalleryFields(content, tooltipGallery, { roots, srcDir, hasPlus });
  expect(await read(true)).toMatchObject({
    examples: ["tooltip", "tooltip/wide"],
  });
  expect(await read(false)).toMatchObject({ examples: ["tooltip"] });
});
