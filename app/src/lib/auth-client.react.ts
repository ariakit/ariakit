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

const BOT_CHECK_FAILED = "VERIFICATION_FAILED";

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
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, ANSWER_TIMEOUT);
  // The client cancels an older request of the session.
  request.signal.addEventListener("abort", abort);
  try {
    const response = await fetch(request, { signal: controller.signal });
    // An answer can also stop after its headers.
    await response.clone().arrayBuffer();
    return response;
  } catch {
    return Response.json({}, { status: 503 });
  } finally {
    clearTimeout(timeout);
  }
}

export const authClient = createAuthClient({
  plugins: [emailOTPClient()],
  fetchOptions: { customFetchImpl: fetchAuth },
});

export interface AuthError {
  status: number;
  code?: string;
}

const errorTexts = new Map([
  ["INVALID_EMAIL", "Enter an email address, such as ada@example.com."],
  [
    "INVALID_EMAIL_OR_PASSWORD",
    "The email address or the password is not correct. If you did not confirm the address yet, choose “Forgot password?”.",
  ],
  ["INVALID_PASSWORD", "The password is not correct."],
  ["PASSWORD_TOO_SHORT", "Use at least 8 characters."],
  ["PASSWORD_TOO_LONG", "Use no more than 128 characters."],
  [
    "PASSWORD_COMPROMISED",
    "This password is in a public list of leaked passwords. Choose another one.",
  ],
  [
    "INVALID_OTP",
    "This code is not correct or does not work anymore. Check it, or send another email.",
  ],
  [
    BOT_CHECK_FAILED,
    "We could not check that you are not a bot. Try again. If that does not help, turn off content blockers for this page and reload it.",
  ],
]);

/**
 * Returns the text that a person sees for an error of the sign-in.
 */
export function getAuthErrorText({ status, code }: AuthError) {
  if (status === 429) return "Too many tries. Wait a minute, then try again.";
  const text = code && errorTexts.get(code);
  return text || "Something went wrong. Try again.";
}

/**
 * Whether the error is about the new password, and not about the code or the
 * email address that came with it.
 */
export function isPasswordError({ code }: AuthError) {
  return !!code?.startsWith("PASSWORD_");
}

/**
 * Emails a code. The answer is the same for an address without an account.
 */
export function sendCode(email: string) {
  return authClient.emailOtp.requestPasswordReset({ email });
}

export interface Credentials {
  email: string;
  password: string;
}

export interface SavePasswordParams extends Credentials {
  code: string;
}

/**
 * Saves the password with the code from the email, and opens the account. The
 * code shows that the person owns the address, so this also confirms a new
 * account. Returns the error when the password is not saved.
 */
export async function savePassword({
  email,
  code,
  password,
}: SavePasswordParams) {
  // Some email apps copy the digits with spaces.
  const otp = code.replace(/\D/g, "");
  const { error } = await authClient.emailOtp.resetPassword({
    email,
    otp,
    password,
  });
  if (error) return error;
  const signIn = await authClient.signIn.email({ email, password });
  if (signIn.error) {
    // The code is used up, so the person cannot try this step again.
    window.location.replace(SIGN_IN_PATH + PASSWORD_SAVED_HASH);
  } else {
    openAccount();
  }
  return null;
}

export const ACCOUNT_PATH = "/plus/";
export const SIGN_IN_PATH = "/sign-in/";
// Tells the sign-in page that a new password is saved. The browser does not
// send this part of the address to the server.
export const PASSWORD_SAVED_HASH = "#password-saved";

/**
 * Opens the account after a sign-in. A new document makes the browser offer to
 * save the password, and Back does not return to the form.
 */
export function openAccount() {
  window.location.replace(ACCOUNT_PATH);
}
