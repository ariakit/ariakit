/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env, waitUntil } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { createAuth } from "./auth.ts";
import { sendEmail } from "./email.ts";

/**
 * Returns the sign-in for one request. Previews have an origin for each pull
 * request, so the origin comes from the request.
 */
export function getAuth(request: Request) {
  return createAuth({
    baseURL: new URL(request.url).origin,
    secret: env.BETTER_AUTH_SECRET,
    turnstileSecretKey: env.TURNSTILE_SECRET_KEY,
    github: {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    },
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
    database: drizzle(env.DB),
    sendEmail,
    waitUntil,
  });
}
