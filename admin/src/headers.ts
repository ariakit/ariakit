/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
/**
 * The headers of each response of a page or an endpoint, also the ones that
 * Astro answers without the middleware, such as a 404 or the 403 of its origin
 * check. Workers Assets serves the style sheet before the Worker runs.
 */
export function getSecurityHeaders(
  env: { ACCESS_TEAM_DOMAIN: string },
  // The development server adds its own scripts.
  withPolicy = !import.meta.env.DEV,
) {
  const headers = new Headers({
    // The pages show personal data, which no cache may keep, and no other site
    // may frame or learn the address of.
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
  });
  if (withPolicy) {
    headers.set(
      "content-security-policy",
      // Astro sends the policy of the scripts and styles of each page, with
      // its hashes (see astro.config.ts). This policy goes next to it, also
      // on responses that are not pages. After the Access session ends, Access
      // answers a form with a redirect to its sign-in page, which goes on to
      // GitHub, and browsers check each redirect against `form-action`.
      `form-action 'self' https://${env.ACCESS_TEAM_DOMAIN} https://github.com; frame-ancestors 'none'; base-uri 'none'`,
    );
  }
  return headers;
}

/**
 * A copy of a response with the headers above. A redirect has headers that
 * cannot change, so this makes a copy.
 */
export function addSecurityHeaders(
  response: Response,
  env: { ACCESS_TEAM_DOMAIN: string },
  withPolicy = !import.meta.env.DEV,
) {
  const headers = new Headers(response.headers);
  for (const [name, value] of getSecurityHeaders(env, withPolicy)) {
    // Browsers enforce each policy of the header, so this one adds to the
    // policy of Astro and does not replace it.
    if (name === "content-security-policy") {
      headers.append(name, value);
    } else {
      headers.set(name, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
