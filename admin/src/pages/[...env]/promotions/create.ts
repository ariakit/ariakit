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
import { createPromotion } from "#admin/promotions.ts";

export const POST: APIRoute = (context) =>
  handleChange(context, {
    run: ({ database, stripe, staffEmail, read }) =>
      createPromotion(database, stripe, {
        changeId: read("changeId"),
        code: read("code"),
        license: read("license"),
        percentOff: read("percentOff"),
        endsOn: read("endsOn"),
        maxRedemptions: read("maxRedemptions"),
        staffEmail,
        reason: read("reason"),
      }),
    done: "promotion",
    page: "/promotions",
  });
