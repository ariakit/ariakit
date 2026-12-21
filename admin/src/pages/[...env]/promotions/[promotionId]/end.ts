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
import { handleChange } from "#admin/changes.ts";
import { endPromotion } from "#admin/promotions.ts";

export const POST: APIRoute = (context) =>
  handleChange(context, {
    run: ({ database, stripe, staffEmail, params, read }) =>
      endPromotion(database, stripe, {
        promotionId: params.promotionId ?? "",
        staffEmail,
        reason: read("reason"),
      }),
    done: "end_promotion",
    page: "/promotions",
  });
