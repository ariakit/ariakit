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
import { setPrice } from "#admin/prices.ts";

export const POST: APIRoute = (context) =>
  handleChange(context, {
    run: ({ database, stripe, staffEmail, read }) =>
      setPrice(database, stripe, {
        changeId: read("changeId"),
        license: read("license"),
        currency: read("currency"),
        country: read("country"),
        amount: read("amount"),
        staffEmail,
        reason: read("reason"),
      }),
    done: "price",
    page: "/prices",
  });
