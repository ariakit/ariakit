/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIRequestContext, Page } from "@playwright/test";
import type { Client, DeviceCodeAnswer } from "ariakit/protocol";
import { CLIENT_HEADER, CLIENT_ID } from "ariakit/protocol";
import { expect } from "./account.e2e-helper.ts";

function getUserAgent(system: string) {
  return `ariakit/3.0.0-beta.1 (${system})`;
}

/** Asks for a code as a program does. */
export async function startCliSignIn(
  request: APIRequestContext,
  system = "Linux",
  client: Client = "cli",
): Promise<DeviceCodeAnswer> {
  const response = await request.post("/api/auth/device/code", {
    headers: {
      "user-agent": getUserAgent(system),
      "cf-ipcountry": "BR",
      [CLIENT_HEADER]: client,
    },
    data: { client_id: CLIENT_ID },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

/** Asks as a program does whether the person allowed the code. */
export async function getToken(
  request: APIRequestContext,
  code: DeviceCodeAnswer,
  system = "Linux",
) {
  const response = await request.post("/api/auth/device/token", {
    headers: { "user-agent": getUserAgent(system) },
    data: {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code: code.device_code,
      client_id: CLIENT_ID,
    },
  });
  return response.json();
}

/** Signs in a program with the account of the page, and returns its token. */
export async function signInCli(
  page: Page,
  request: APIRequestContext,
  system = "Linux",
): Promise<string> {
  const code = await startCliSignIn(request, system);
  await page.goto(code.verification_uri_complete);
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Go back to your terminal or agent" }),
  ).toBeVisible();
  const answer = await getToken(request, code, system);
  expect(answer).toHaveProperty("access_token");
  return answer.access_token;
}
