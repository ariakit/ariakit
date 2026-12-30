/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIContext } from "astro";
import { defineMiddleware } from "astro/middleware";
import { env } from "cloudflare:workers";
import { getStaffEmail } from "./access.ts";
import { getEnvironment } from "./environments.ts";

/** The parts of the context that the middleware reads and sets. */
export interface RequestContext extends Pick<
  APIContext,
  "request" | "url" | "params"
> {
  locals: Partial<App.Locals>;
}

/**
 * Lets in only the staff that Cloudflare Access signed in, and gives the page
 * its environment from the start of the address.
 */
export async function handleRequest(
  context: RequestContext,
  next: () => Promise<Response>,
) {
  const staffEmail = await getStaffEmail(context.request, env);
  if (!staffEmail) {
    return new Response("Open this page through admin.ariakit.com.", {
      status: 403,
    });
  }
  const environment = getEnvironment(context.params.env);
  if (!environment) {
    return new Response("No page has this address.", { status: 404 });
  }
  context.locals.staffEmail = staffEmail;
  context.locals.environment = environment;
  context.locals.path = context.url.pathname;
  return next();
}

// From the package, not astro:middleware, so the tests can import this file.
export const onRequest = defineMiddleware(handleRequest);
