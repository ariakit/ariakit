/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { errorExamples } from "ariakit/api-examples";
import { CLIENT_HEADER } from "ariakit/protocol";
import { test } from "#app/test-utils/fixtures.ts";
import { createVisitor, signUp } from "./account.e2e-helper.ts";
import { signInProgram } from "./program.e2e-helper.ts";

test("a program uses the account until it signs out", async ({
  page,
  request,
}) => {
  const email = await createVisitor(page);
  await signUp(page, email);
  const token = await signInProgram(page, request);
  const headers = {
    authorization: `Bearer ${token}`,
    [CLIENT_HEADER]: "cli",
  };
  const url = "/api/cli/v1/session";
  const session = await request.get(url, { headers });
  expect(await session.json()).toEqual({ email, plus: false });
  // A program sends no origin, and the site refuses some requests without one.
  const end = await request.delete(url, { headers });
  expect(end.status()).toBe(204);
  const refused = await request.get(url, { headers });
  const { status, answer } = errorExamples.SIGN_IN;
  expect(refused.status()).toBe(status);
  expect(await refused.json()).toEqual(answer);
});
