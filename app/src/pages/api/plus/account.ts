/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { readPlusAccount } from "#app/lib/plus-page.server.ts";
import { getRequestUser } from "#app/lib/plus.server.ts";
import { privateJson, privateRoute } from "#app/lib/private-route.ts";

export const prerender = false;

/**
 * The licenses, teams, invitations, and machines of the person who is signed
 * in. The account page comes with them, and reads them again here after a
 * change.
 */
export const GET = privateRoute(async ({ request }) => {
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const account = await readPlusAccount(user, new URL(request.url).origin);
  // Another tab can have signed in another person since the page opened.
  return privateJson({ userId: user.id, account }, { headers });
});
