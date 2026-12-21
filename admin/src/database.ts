/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { drizzle } from "drizzle-orm/d1";
import type { EnvironmentId } from "./environments.ts";
import * as schema from "./schema.ts";

export function createDatabase(d1: D1Database) {
  return drizzle(d1, { schema });
}

/** A Drizzle database, with its D1 binding in `$client`. */
export type Database = ReturnType<typeof createDatabase>;

export interface EnvironmentsEnv {
  DB: D1Database;
  PREVIEW_DB: D1Database;
}

/** The database of an environment. */
export function getDatabase(id: EnvironmentId, env: EnvironmentsEnv) {
  return createDatabase(id === "preview" ? env.PREVIEW_DB : env.DB);
}
