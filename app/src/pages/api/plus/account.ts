/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { getPlusAccount } from "#app/lib/checkout.ts";
import { getDatabase, getRequestUser } from "#app/lib/plus.server.ts";
import { privateJson, privateRoute } from "#app/lib/private-route.ts";

export const prerender = false;

/**
 * The licenses, teams, and invitations of the person who is signed in. The
 * account page is the same file for everyone, so it reads them from here.
 */
export const GET = privateRoute(async ({ request }) => {
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const account = await getPlusAccount(getDatabase(), user);
  return privateJson(account, { headers });
});
