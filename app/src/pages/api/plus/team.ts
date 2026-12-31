/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createInvitationEmail } from "#app/components/auth-emails.react.tsx";
import { sendEmail } from "#app/lib/email.ts";
import { SIGN_IN_PATH } from "#app/lib/paths.ts";
import {
  getDatabase,
  getRequestUser,
  isSameOrigin,
} from "#app/lib/plus.server.ts";
import { privateJson, privateRoute } from "#app/lib/private-route.ts";
import { runTeamAction, teamActionSchema } from "#app/lib/teams.ts";

export const prerender = false;

/**
 * Changes a team, or answers an invitation, for the person who is signed in.
 * `teamActionSchema` has the actions.
 */
export const POST = privateRoute(async ({ request }) => {
  if (!isSameOrigin(request)) {
    return privateJson({ error: "origin" }, { status: 403 });
  }
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const body: unknown = await request.json().catch(() => null);
  const { data: action } = teamActionSchema.safeParse(body);
  if (!action) {
    return privateJson({ error: "action" }, { status: 400, headers });
  }
  const url = new URL(SIGN_IN_PATH, request.url).href;
  const error = await runTeamAction({
    database: getDatabase(),
    user,
    action,
    sendInvitation: (invitation) =>
      sendEmail({
        to: invitation.email,
        ...createInvitationEmail({ ...invitation, owner: user.email, url }),
      }),
  });
  if (!error) return privateJson({}, { headers });
  const status = error === "send" ? 502 : 409;
  return privateJson({ error }, { status, headers });
});
