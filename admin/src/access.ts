/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { JWTVerifyGetKey } from "jose";
import { createRemoteJWKSet, jwtVerify } from "jose";

// Cloudflare Access adds this header to each request that it lets through.
// https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
export const ACCESS_HEADER = "cf-access-jwt-assertion";

export interface AccessEnv {
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUDIENCE: string;
  DEV_STAFF_EMAIL?: string;
}

// The keys of the team, which jose fetches once for each instance of the Worker
// and again when Access rotates them.
const remoteKeys = new Map<string, JWTVerifyGetKey>();

function getRemoteKeys(teamDomain: string) {
  let keys = remoteKeys.get(teamDomain);
  if (!keys) {
    const url = new URL(`https://${teamDomain}/cdn-cgi/access/certs`);
    keys = createRemoteJWKSet(url);
    remoteKeys.set(teamDomain, keys);
  }
  return keys;
}

/**
 * Returns the email address of the staff person who sent the request, or `null`
 * when Cloudflare Access did not sign it for this application. Access already
 * refuses everyone else, so this only matters for a request that reaches the
 * Worker another way.
 */
export async function getStaffEmail(
  request: Request,
  env: AccessEnv,
  keys = getRemoteKeys(env.ACCESS_TEAM_DOMAIN),
) {
  // Only `cf dev` builds keep this branch, and only its config has the address.
  if (import.meta.env.DEV && env.DEV_STAFF_EMAIL) {
    return env.DEV_STAFF_EMAIL;
  }
  const token = request.headers.get(ACCESS_HEADER);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      audience: env.ACCESS_AUDIENCE,
      algorithms: ["RS256"],
    });
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}
