/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { bindings, defineConfig } from "cf/config";

// The databases of the site. Its deploys apply the migrations of
// app/migrations, so this Worker never changes the tables.
// scripts/check-migrations.ts checks both databases before each deploy.
export const PRODUCTION_DATABASE_ID = "da88ee9e-44fc-47dc-9c66-b98473a619c1";
export const PREVIEW_DATABASE_ID = "68c6e93b-a6ea-4331-ab1d-d7fbaa5b6c84";

// The date of the site. The runtime of `astro dev` and of the tests cannot run
// a date later than its own release.
export const COMPATIBILITY_DATE = "2026-12-08";

// The team and the application "Ariakit Admin" in Cloudflare Access. Neither is
// a secret: Access signs the header with keys that only Cloudflare holds.
export const ACCESS_TEAM_DOMAIN = "ariakit-pages.cloudflareaccess.com";
export const ACCESS_AUDIENCE =
  "d3f0987e88737e21482846259718b32838bc3112a2be90e28b257a94e420a2d5";

// `astro dev` uses the development mode, and `astro build` the production mode.
export default defineConfig(({ mode }) => ({
  worker: {
    name: "ariakit-admin",
    compatibilityDate: COMPATIBILITY_DATE,
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker.ts",
    // Each page waits for several queries in a row, so the Worker runs near the
    // databases, as the Worker of the site does.
    placement: { mode: "smart" },
    // Cloudflare Access protects admin.ariakit.com, the only address of this
    // Worker. Other addresses would skip Access, and the Worker would refuse
    // their requests anyway, because they have no signed header.
    domains: ["admin.ariakit.com"],
    workersDev: false,
    previewUrls: false,
    env: {
      DB: bindings.d1({ id: PRODUCTION_DATABASE_ID }),
      PREVIEW_DB: bindings.d1({ id: PREVIEW_DATABASE_ID }),
      ACCESS_TEAM_DOMAIN: bindings.text(ACCESS_TEAM_DOMAIN),
      ACCESS_AUDIENCE: bindings.text(ACCESS_AUDIENCE),
      // The keys of the Stripe account of Ariakit FZ-LLC: the live key for
      // production, and the test key for preview, as the site uses each. The
      // deploy workflow passes both, and a local server reads the same names
      // from its environment.
      STRIPE_SECRET_KEY: bindings.secret(),
      PREVIEW_STRIPE_SECRET_KEY: bindings.secret(),
      // A local server has no Access in front of it, so it signs in everyone as
      // this address. src/access.ts reads it only in development builds.
      ...(mode === "development" && {
        DEV_STAFF_EMAIL: bindings.text("dev@localhost"),
      }),
    },
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
  },
}));
