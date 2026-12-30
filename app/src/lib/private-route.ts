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
import { logError } from "./log-error.ts";

/** A JSON answer that only this person may see. */
export function privateJson(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("cache-control", "private, no-store");
  return Response.json(data, { ...init, headers });
}

/** The same for a saved JSON, which this passes on without reading it. */
export function privateJsonStream(stream: ReadableStream) {
  const headers = {
    "cache-control": "private, no-store",
    "content-type": "application/json",
  };
  return new Response(stream, { headers });
}

/**
 * Wraps a route whose queries have an email address. Astro would log a failed
 * query with all its values.
 */
export function privateRoute(route: APIRoute): APIRoute {
  return async (context) => {
    try {
      return await route(context);
    } catch (error) {
      logError(`${context.request.method} ${context.url.pathname}:`, error);
      return privateJson({ error: "server" }, { status: 500 });
    }
  };
}
