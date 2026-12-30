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
import { getAccountPage, handleChange } from "#admin/changes.ts";
import { unlinkPurchase } from "#admin/data.ts";

export const POST: APIRoute = (context) =>
  handleChange(context, {
    run: ({ database, staffEmail, params, read }) =>
      unlinkPurchase(database, {
        userId: params.id ?? "",
        purchaseId: params.purchaseId ?? "",
        staffEmail,
        reason: read("reason"),
      }),
    done: "unlink",
    page: getAccountPage(context.params.id ?? ""),
  });
