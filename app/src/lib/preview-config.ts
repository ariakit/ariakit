/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { z } from "astro/zod";
import { PLUS_DIR } from "./plus-folder.ts";
import type {
  PreviewDiscoveryOptions,
  PreviewRootOptions,
} from "./preview-discovery.ts";

export const RECIPES_PREVIEW_KIND = "recipes";
export const COMPONENTS_PREVIEW_KIND = "components";
export const SANDBOX_PREVIEW_KIND = "sandbox";
export const STYLES_PREVIEW_KIND = "styles";

export const PREVIEW_KINDS = [
  RECIPES_PREVIEW_KIND,
  COMPONENTS_PREVIEW_KIND,
  SANDBOX_PREVIEW_KIND,
  STYLES_PREVIEW_KIND,
] as const;

export const PreviewKindSchema = z.enum(PREVIEW_KINDS);

export type PreviewKind = z.infer<typeof PreviewKindSchema>;

interface PreviewConfigRoot extends PreviewRootOptions {
  kind: PreviewKind;
}

interface PreviewConfig extends PreviewDiscoveryOptions {
  roots: PreviewConfigRoot[];
}

export const previewConfig = {
  roots: [
    {
      kind: RECIPES_PREVIEW_KIND,
      dir: "recipes",
      metadataRequired: true,
      // Descriptions are meant for AI agents that choose between examples.
      descriptionRequired: true,
    },
    {
      kind: RECIPES_PREVIEW_KIND,
      dir: `${PLUS_DIR}/recipes`,
      metadataRequired: true,
      descriptionRequired: true,
      plus: true,
    },
    {
      kind: COMPONENTS_PREVIEW_KIND,
      dir: "docs/components",
      metadataRequired: true,
      // Component pages and recipes can share a slug, such as skeleton.
      idPrefix: "components",
    },
    {
      kind: SANDBOX_PREVIEW_KIND,
      dir: "sandbox",
      metadataRequired: false,
    },
    {
      kind: SANDBOX_PREVIEW_KIND,
      dir: `${PLUS_DIR}/sandbox`,
      metadataRequired: false,
      plus: true,
    },
    {
      // The figures of the Styles pages, in the folders of their pages.
      kind: STYLES_PREVIEW_KIND,
      dir: "docs/styles",
      metadataRequired: false,
      idPrefix: "styles",
    },
  ],
} satisfies PreviewConfig;
