/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ACCOUNT_PATH, LICENSE_PATH, PRICING_PATH } from "./paths.ts";

interface SitePage {
  pagePath: string;
  title: string;
  description: string;
}

/**
 * The pages of the site that are in no content collection, with the props of
 * their metadata. The Open Graph images of these pages show the same text.
 */
export const sitePages = {
  plus: {
    pagePath: ACCOUNT_PATH,
    title: "Ariakit Plus",
    description:
      "Let your agent build it. Plus gives it every example, every component, and our design rules.",
  },
  license: {
    pagePath: LICENSE_PATH,
    title: "License agreement",
    description:
      "What you can do with Ariakit Plus, who can use it, and how refunds work.",
  },
  pricing: {
    pagePath: PRICING_PATH,
    title: "Pricing",
    description:
      "Start with the free components, styles, and examples. Add Ariakit Plus for the rest, with one payment and lifetime updates.",
  },
} satisfies Record<string, SitePage>;
