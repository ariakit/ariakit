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
import { getTeamPage, handleChange } from "#admin/changes.ts";
import { changeOwner } from "#admin/teams.ts";

export const POST: APIRoute = (context) =>
  handleChange(context, {
    run: ({ database, staffEmail, params, read }) =>
      changeOwner(database, {
        teamId: params.id ?? "",
        ownerId: read("ownerId"),
        newOwner: read("newOwner"),
        staffEmail,
        reason: read("reason"),
      }),
    done: "owner",
    page: getTeamPage(context.params.id ?? ""),
  });
