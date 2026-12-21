/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// The tables of the site, from its own source, so a change to a table and to
// the dashboard can land in one pull request. The deploys of the site apply the
// migrations: the dashboard never changes the tables.
export * from "../../app/src/lib/auth-schema.ts";
export * from "../../app/src/lib/db-schema.ts";
