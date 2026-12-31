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
import { getInstallMarkdown } from "#app/lib/install.ts";

/**
 * The guide to the command line as Markdown, which a person names to their
 * agent.
 */
export const GET: APIRoute = ({ site, url }) => {
  return new Response(getInstallMarkdown(site ?? url), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
};
