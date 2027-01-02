/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { join, posix, relative, sep } from "node:path";
import cloudflare from "@astrojs/cloudflare";
import { rehypeHeadingIds, unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import solid from "@astrojs/solid-js";
import tailwindcss from "@tailwindcss/vite";
import type { AstroIntegration } from "astro";
import { defineConfig } from "astro/config";
import { Features } from "lightningcss";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import { hasPlusExamples, plusStylesPlugin } from "./src/lib/plus-folder.ts";
import { minifyPlusPlugin } from "./src/lib/plus-minify.ts";
import { missingPlusPlugin } from "./src/lib/plus-missing.ts";
import { previewConfig } from "./src/lib/preview-config.ts";
import { resolvePreviewRoots } from "./src/lib/preview-discovery.ts";
import { previewFenceSourceIntegration } from "./src/lib/preview-fence-source.ts";
import { previewIntegration } from "./src/lib/preview-integration.ts";
import { rehypeHtmlComponents } from "./src/lib/rehype.ts";
import { remarkCallouts } from "./src/lib/remark-callout.ts";
import { remarkCodeFences } from "./src/lib/remark-code-fence.server.ts";
import { remarkGalleryExamples } from "./src/lib/remark-gallery.ts";
import { remarkPreviewFences } from "./src/lib/remark-preview-fence.ts";
import { sourcePlugin } from "./src/lib/source.ts";

const port = Number(process.env.APP_PORT) || 4321;
const inspectorPort = Number(process.env.APP_INSPECTOR_PORT) || 0;
const srcDir = join(import.meta.dirname, "src");
const previewRoots = resolvePreviewRoots({ ...previewConfig, srcDir });
const hasPlus = hasPlusExamples(srcDir);

// The MDX of guides, recipes, component pages, and Styles pages renders in the
// main body. Descriptions, galleries, and previews render elsewhere. These
// patterns follow the loaders in content.config.ts.
const bodyContentPatterns = [
  "guides/*/*.mdx",
  "recipes/*/index.mdx",
  "docs/components/*/index.mdx",
  "docs/styles/{guides,utilities}/*/index.mdx",
];

function isBodyContent(filePath: string) {
  const path = relative(srcDir, filePath).split(sep).join("/");
  return bodyContentPatterns.some((pattern) =>
    posix.matchesGlob(path, pattern),
  );
}

// Wrap the Cloudflare preview entrypoint so local preview servers honor runtime
// NEXTJS_PORT overrides without declaring a required Cloudflare secret.
function withPreviewNextjsRedirect(
  adapter: AstroIntegration,
): AstroIntegration {
  const onConfigDone = adapter.hooks["astro:config:done"];
  return {
    ...adapter,
    hooks: {
      ...adapter.hooks,
      "astro:config:done": (options) => {
        return onConfigDone?.({
          ...options,
          setAdapter: (adapterConfig) => {
            options.setAdapter({
              ...adapterConfig,
              previewEntrypoint: join(
                import.meta.dirname,
                "src/lib/cloudflare-preview.ts",
              ),
            });
          },
        });
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site:
    process.env.NODE_ENV === "production"
      ? "https://next.ariakit.com"
      : `http://localhost:${port}`,

  srcDir: "src",

  server: {
    port,
    host: true,
    allowedHosts: true,
  },

  devToolbar: {
    enabled: false,
  },

  // The client router turns this on. The site has its own in page-preload.ts.
  prefetch: false,

  adapter: withPreviewNextjsRedirect(
    cloudflare({
      imageService: "compile",
      inspectorPort,
    }),
  ),

  build: {
    // Prerendering thousands of reference partial pages is the bulk of the
    // build. Rendering a few pages concurrently overlaps their async work
    // (collection reads, markdown rendering, file writes) without exhausting
    // memory on CI runners.
    concurrency: 4,
  },

  vite: {
    css: {
      lightningcss: {
        // Lowering :dir() to :lang() ignores explicit and inherited dir values.
        // Keep the native selector so production layout follows HTML direction.
        exclude: Features.DirSelector,
      },
    },
    build: {
      // Perf CI enables this so CDP script profiles can resolve source maps. It
      // uploads the build, so the maps have only positions, and not the code.
      sourcemap: process.env.PERF_SOURCE_MAP === "true",
      rolldownOptions: {
        output: {
          sourcemapExcludeSources: true,
          // CI also uploads the code of the server, which keeps these comments.
          // In the Plus components, they are a part of the private source.
          comments: { jsdoc: false },
        },
      },
    },
    plugins: [
      missingPlusPlugin(srcDir),
      plusStylesPlugin(srcDir),
      minifyPlusPlugin(),
      tailwindcss(),
      sourcePlugin(previewRoots),
    ],
    optimizeDeps: {
      // Keep the linked workspace @ariakit/react package out of Vite's
      // optimizer when bundling @wordpress/components. Otherwise Vite's
      // rolldownDepPlugin resolves .tsx modules as both external and bundled.
      // https://github.com/vitejs/vite/blob/v8.4.0/packages/vite/src/node/optimizer/rolldownDepPlugin.ts#L138-L198
      // https://github.com/rolldown/rolldown/pull/11421
      exclude: ["@ariakit/react"],
    },
  },

  markdown: {
    syntaxHighlight: false,
    processor: unified({
      remarkPlugins: [
        // GitHub alerts must be at the top level of the page, which the code
        // fence plugin wraps in JSX elements, so this plugin runs first.
        remarkCallouts,
        [remarkGalleryExamples, { roots: previewRoots, srcDir, hasPlus }],
        // The preview plugin removes its word from the info string, which the
        // code fence plugin would report as an unknown option.
        remarkPreviewFences,
        // An example card goes in a popout, like the code fences. A page names
        // each figure that it imports with a Figure suffix, such as
        // ConcentricRadiusFigure, so the figure gets a wider feature band. A
        // Detail suffix gives it a popout, and a Spread suffix all of main.
        [
          remarkCodeFences,
          {
            isBodyContent,
            popouts: ["ExampleCard", "ComponentExample", /Detail$/],
            features: [/Figure$/],
            spreads: [/Spread$/],
          },
        ],
      ],
      rehypePlugins: [
        rehypeHtmlComponents,
        rehypeHeadingIds,
        [rehypeAutolinkHeadings, { behavior: "wrap" }],
      ],
    }),
  },

  integrations: [
    previewIntegration(previewConfig),
    previewFenceSourceIntegration({ dir: "docs/styles" }),
    react({ include: ["**/*.react.*", "../packages/*react*/**"] }),
    solid({ include: ["**/*.solid.*", "../packages/*solid*/**"] }),
    mdx({ extendMarkdownConfig: true }),
  ],
});
