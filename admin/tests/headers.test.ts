/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { addSecurityHeaders } from "../src/headers.ts";

const env = { ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com" };

test("the policy of the dashboard goes next to the policy of Astro", () => {
  const astroPolicy = "default-src 'none'; script-src 'self' 'sha256-abc='";
  const response = addSecurityHeaders(
    new Response("<p>Page</p>", {
      headers: { "content-security-policy": astroPolicy },
    }),
    env,
    true,
  );
  const policies = response.headers.get("content-security-policy") ?? "";
  // A comma separates the policies of one header, and browsers enforce each.
  expect(policies.split(", ")).toEqual([
    astroPolicy,
    "form-action 'self' https://team.cloudflareaccess.com https://github.com; frame-ancestors 'none'; base-uri 'none'",
  ]);
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("a response with no policy of Astro gets the policy of the dashboard", () => {
  const response = addSecurityHeaders(
    Response.redirect("https://admin.ariakit.com/", 303),
    env,
    true,
  );
  expect(response.status).toBe(303);
  expect(response.headers.get("content-security-policy")).toContain(
    "frame-ancestors 'none'",
  );
});
