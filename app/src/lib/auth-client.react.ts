/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { getBotCheckToken } from "#app/components/bot-check.react.tsx";
import { BOT_CHECK_HEADER, botCheckedPaths } from "#app/lib/bot-check.ts";
import { BOT_CHECK_FAILED } from "./auth-errors.ts";

// The server asks other services, such as the one of the bot check, and can
// wait for them. The form must not wait longer than this.
const ANSWER_TIMEOUT = 30 * 1000;

/**
 * Sends a request of the client, with a token of the bot check when the server
 * asks for one. Every problem becomes an answer, since the client would throw
 * an error of `fetch`.
 */
async function fetchAuth(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init);
  if (botCheckedPaths.some((path) => request.url.endsWith(path))) {
    try {
      request.headers.set(BOT_CHECK_HEADER, await getBotCheckToken());
    } catch {
      return Response.json({ code: BOT_CHECK_FAILED }, { status: 403 });
    }
  }
  const signal = AbortSignal.any([
    // The client cancels an older request of the session.
    request.signal,
    AbortSignal.timeout(ANSWER_TIMEOUT),
  ]);
  try {
    const response = await fetch(request, { signal });
    // An answer can also stop after its headers.
    await response.clone().arrayBuffer();
    return response;
  } catch {
    return Response.json({}, { status: 503 });
  }
}

export const authClient = createAuthClient({
  plugins: [emailOTPClient()],
  fetchOptions: { customFetchImpl: fetchAuth },
});

/**
 * Emails a code for a new password. The answer is the same for an address
 * without an account.
 */
export function sendPasswordCode(email: string) {
  return authClient.emailOtp.requestPasswordReset({ email });
}

export interface SavePasswordParams {
  email: string;
  code: string;
  password: string;
}

export interface DeleteAccountParams {
  /** The account that the person confirmed. */
  userId: string;
  /** For an account that has one. */
  password?: string;
}

/**
 * Deletes an account. The server refuses with `ACCOUNT_CHANGED` when another
 * one is signed in now. The function of the client cannot send the id.
 */
export function deleteAccount(body: DeleteAccountParams) {
  return authClient.$fetch<unknown, { code?: string }>("/delete-user", {
    method: "POST",
    body,
  });
}

/** Saves a new password with the code from the email, and signs in with it. */
export function savePassword({ email, code, password }: SavePasswordParams) {
  return authClient.emailOtp.resetPassword({ email, otp: code, password });
}
