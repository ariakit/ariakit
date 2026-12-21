/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defaultExclude, defineConfig } from "vitest/config";

export default defineConfig({
  // Run the tests inside the Workers runtime with the bindings from
  // cloudflare.config.ts. Each database is a new local one.
  plugins: [
    cloudflareTest(async () => ({
      config: true,
      miniflare: {
        bindings: {
          // tests/setup.ts applies the migrations to both databases.
          TEST_MIGRATIONS: await readD1Migrations(
            path.join(import.meta.dirname, "../app/migrations"),
          ),
        },
      },
    })),
  ],
  test: {
    watch: false,
    include: ["**/*.test.ts", "**/*.test.tsx"],
    // Tests in Claude Code worktrees would run against the Worker of this
    // checkout, not their own.
    exclude: [...defaultExclude, "**/.claude/**"],
    setupFiles: ["./tests/setup.ts"],
  },
});
