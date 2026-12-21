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
import { grantLicense } from "#admin/data.ts";

export const POST: APIRoute = (context) =>
  handleChange(context, {
    run: ({ database, staffEmail, params, read }) =>
      grantLicense(database, {
        userId: params.id ?? "",
        grantId: read("grantId"),
        staffEmail,
        reason: read("reason"),
      }),
    done: "grant",
    page: getAccountPage(context.params.id ?? ""),
  });
