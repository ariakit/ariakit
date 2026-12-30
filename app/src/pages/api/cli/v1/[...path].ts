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
import { answerCli } from "#app/lib/cli-api.ts";
import { getDatabase, getVersionStore } from "#app/lib/plus.server.ts";

export const prerender = false;

/** All addresses for programs, so that an unknown one also gets our error. */
export const ALL: APIRoute = ({ request }) =>
  answerCli(request, {
    database: getDatabase(),
    store: getVersionStore(),
  });
