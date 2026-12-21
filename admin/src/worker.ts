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

/**
 * The headers of each response of a page or an endpoint, also the ones that
 * Astro answers without the middleware, such as a 404 or the 403 of its origin
 * check. Workers Assets serves the style sheet before the Worker runs.
 */
export function getSecurityHeaders(env: { ACCESS_TEAM_DOMAIN: string }) {
  const headers = new Headers({
    // The pages show personal data, which no cache may keep, and no other site
    // may frame or learn the address of.
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
  });
  // The development server adds its own scripts.
  if (!import.meta.env.DEV) {
    headers.set(
      "content-security-policy",
      // The pages load only their style sheet and run no scripts. The style
      // recipes set custom properties in style attributes. After the Access
      // session ends, Access answers a form with a redirect to its sign-in
      // page, which goes on to GitHub, and browsers check each redirect against
      // `form-action`.
      `default-src 'none'; style-src 'self' 'unsafe-inline'; form-action 'self' https://${env.ACCESS_TEAM_DOMAIN} https://github.com; frame-ancestors 'none'; base-uri 'none'`,
    );
  }
  return headers;
}

export default {
  async fetch(request, env, context) {
    const response = await server.fetch(request, env, context);
    // A redirect has headers that cannot change, so this makes a copy.
    const headers = new Headers(response.headers);
    for (const [name, value] of getSecurityHeaders(env)) {
      headers.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
