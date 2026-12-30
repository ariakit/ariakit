/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { answerPlusCode } from "#app/lib/plus-code.server.ts";
import {
  getDatabase,
  getRequestUser,
  getVersionStore,
} from "#app/lib/plus.server.ts";
import { hasPlus } from "#app/lib/plus.ts";
import { privateRoute } from "#app/lib/private-route.ts";

export const prerender = false;

/** The code of the examples that need Ariakit Plus, for the panel of a card. */
export const GET = privateRoute(async ({ request, url }) => {
  const { user, headers } = await getRequestUser(request);
  return answerPlusCode({
    name: url.searchParams.get("name") ?? "",
    store: getVersionStore(),
    isSignedIn: !!user,
    hasPlus: async () => !!user && hasPlus(getDatabase(), user.id),
    headers,
  });
});
