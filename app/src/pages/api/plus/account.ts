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
import { getPlusAccount } from "#app/lib/checkout.ts";
import {
  getDatabase,
  getRequestUser,
  privateJson,
} from "#app/lib/plus.server.ts";

export const prerender = false;

/**
 * The licenses and teams of the person who is signed in. The account page is
 * the same file for everyone, so it reads them from here.
 */
export const GET: APIRoute = async ({ request }) => {
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const account = await getPlusAccount(getDatabase(), user.id);
  return privateJson(account, { headers });
};
