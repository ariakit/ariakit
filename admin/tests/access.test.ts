/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { JWTPayload } from "jose";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { expect, test } from "vitest";
import type { AccessEnv } from "../src/access.ts";
import { ACCESS_HEADER, getStaffEmail } from "../src/access.ts";

const env: AccessEnv = {
  ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
  ACCESS_AUDIENCE: "audience-of-the-dashboard",
};

// Stands for the keys of the Access team, and for the key of someone else.
async function createKeys() {
  const team = await generateKeyPair("RS256");
  const stranger = await generateKeyPair("RS256");
  const jwk = {
    ...(await exportJWK(team.publicKey)),
    kid: "team",
    alg: "RS256",
  };
  return { team, stranger, keySet: createLocalJWKSet({ keys: [jwk] }) };
}

interface SignParams {
  key: Parameters<SignJWT["sign"]>[0];
  payload?: JWTPayload;
  audience?: string;
  issuer?: string;
  expiresIn?: string;
}

function sign({
  key,
  payload = { email: "staff@ariakit.org" },
  audience = env.ACCESS_AUDIENCE,
  issuer = `https://${env.ACCESS_TEAM_DOMAIN}`,
  expiresIn = "5m",
}: SignParams) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "RS256", kid: "team" })
    .setAudience(audience)
    .setIssuer(issuer)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

function requestWith(token?: string) {
  const headers: Record<string, string> = token
    ? { [ACCESS_HEADER]: token }
    : {};
  return new Request("https://admin.ariakit.com/", { headers });
}

test("only the header that Access signed for this dashboard names staff", async () => {
  const { team, stranger, keySet } = await createKeys();
  const check = async (token?: string) =>
    getStaffEmail(requestWith(token), env, keySet);

  expect(await check(await sign({ key: team.privateKey }))).toBe(
    "staff@ariakit.org",
  );
  expect(await check()).toBeNull();
  expect(await check("not a token")).toBeNull();
  // Another application of the same team, such as the one of
  // preview.ariakit.com.
  expect(
    await check(await sign({ key: team.privateKey, audience: "another" })),
  ).toBeNull();
  expect(
    await check(
      await sign({
        key: team.privateKey,
        issuer: "https://other.cloudflareaccess.com",
      }),
    ),
  ).toBeNull();
  expect(
    await check(await sign({ key: team.privateKey, expiresIn: "-1m" })),
  ).toBeNull();
  expect(await check(await sign({ key: stranger.privateKey }))).toBeNull();
  expect(
    await check(await sign({ key: team.privateKey, payload: {} })),
  ).toBeNull();
});
