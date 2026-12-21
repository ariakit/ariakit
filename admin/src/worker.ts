/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import server from "@astrojs/cloudflare/entrypoints/server";
import { addSecurityHeaders } from "./headers.ts";

export default {
  async fetch(request, env, context) {
    const response = await server.fetch(request, env, context);
    return addSecurityHeaders(response, env);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
