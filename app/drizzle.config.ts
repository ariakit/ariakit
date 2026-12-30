/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { defineConfig } from "drizzle-kit";

// After a change of the tables, run `pnpm -F app run db-generate` and commit
// the new files. The deploy workflows apply them before the app is deployed.
export default defineConfig({
  dialect: "sqlite",
  schema: ["./src/lib/auth-schema.ts", "./src/lib/db-schema.ts"],
  out: "./migrations",
});
