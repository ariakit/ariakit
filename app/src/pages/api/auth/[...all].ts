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
import { getAuth } from "#app/lib/auth.server.ts";
import { handleAuthRequest } from "#app/lib/auth.ts";

export const prerender = false;

export const ALL: APIRoute = ({ request }) =>
  handleAuthRequest(getAuth(request), request);
