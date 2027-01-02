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
import {
  ACCESS_AUDIENCE,
  ACCESS_TEAM_DOMAIN,
  COMPATIBILITY_DATE,
} from "./cloudflare.config.ts";

export default defineConfig({
  // Run the tests inside the Workers runtime with the bindings of the Worker,
  // listed here because cloudflare.config.ts names an entrypoint that only
  // Astro can build. Each database is a new local one.
  plugins: [
    cloudflareTest(async () => ({
      miniflare: {
        compatibilityDate: COMPATIBILITY_DATE,
        compatibilityFlags: ["nodejs_compat"],
        d1Databases: ["DB", "PREVIEW_DB"],
        bindings: {
          ACCESS_TEAM_DOMAIN,
          ACCESS_AUDIENCE,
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
    // The entry of this package imports each of its thousands of icons from a
    // file of its own, and the Workers runtime loads them one by one. Bundle
    // them first, so the first view that uses an icon loads in time.
    deps: {
      optimizer: { ssr: { enabled: true, include: ["@tabler/icons-react"] } },
    },
  },
});
