/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { endLogin, getLogins, loginActionSchema } from "#app/lib/logins.ts";
import {
  getDatabase,
  getRequestUser,
  isSameOrigin,
} from "#app/lib/plus.server.ts";
import { privateJson, privateRoute } from "#app/lib/private-route.ts";

export const prerender = false;

/**
 * The machines where a program uses the account of the person who is signed in.
 * The route of the sign-in library for this refuses a person who signed in more
 * than a day ago, and it sends the token of each session.
 */
export const GET = privateRoute(async ({ request }) => {
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const logins = await getLogins(getDatabase(), user.id);
  return privateJson({ logins }, { headers });
});

/** Signs out one of these machines. `loginActionSchema` has the body. */
export const POST = privateRoute(async ({ request }) => {
  if (!isSameOrigin(request)) {
    return privateJson({ error: "origin" }, { status: 403 });
  }
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const body: unknown = await request.json().catch(() => null);
  const { data: action } = loginActionSchema.safeParse(body);
  if (!action) {
    return privateJson({ error: "action" }, { status: 400, headers });
  }
  await endLogin(getDatabase(), { id: action.id, userId: user.id });
  return privateJson({}, { headers });
});
