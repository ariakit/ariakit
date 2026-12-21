/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { getAuth } from "./auth.server.ts";

export function getDatabase() {
  return drizzle(env.DB);
}

/**
 * Returns the person who sends a request, with the headers that the answer must
 * pass on. The library renews the session cookie while a person uses the site,
 * and it sends the new cookie in these headers.
 */
export async function getRequestUser(request: Request) {
  const { headers, response } = await getAuth(request).api.getSession({
    headers: request.headers,
    returnHeaders: true,
  });
  return { user: response?.user ?? null, headers };
}

/**
 * Whether a request that changes something comes from a page of this site. The
 * session cookie already stays out of requests from other sites, so this only
 * adds a second check.
 */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin === new URL(request.url).origin;
}

/** A JSON answer that only this person may see. */
export function privateJson(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("cache-control", "private, no-store");
  return Response.json(data, { ...init, headers });
}
