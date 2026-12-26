/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { PlusAccess, PlusAccessAnswer } from "#app/lib/plus-access.ts";
import { getDatabase, getRequestUser } from "#app/lib/plus.server.ts";
import { hasPlus } from "#app/lib/plus.ts";
import { privateJson, privateRoute } from "#app/lib/private-route.ts";

export const prerender = false;

/**
 * Whether the person has Ariakit Plus. The pages are static files, so their
 * cards read it from here. It only decides what a card shows: the MCP server
 * and the route with the code of the Plus examples check it again.
 */
export const GET = privateRoute(async ({ request }) => {
  const { user, headers } = await getRequestUser(request);
  const getAccess = async (): Promise<PlusAccess> => {
    if (!user) return "signedOut";
    return (await hasPlus(getDatabase(), user.id)) ? "plus" : "none";
  };
  const answer: PlusAccessAnswer = { access: await getAccess() };
  return privateJson(answer, { headers });
});
