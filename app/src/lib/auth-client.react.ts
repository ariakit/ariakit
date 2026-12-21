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
import { ACCOUNT_PATH, getLocalPath, NEXT_PARAM, withNext } from "./paths.ts";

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
  [
    "CREDENTIAL_ACCOUNT_NOT_FOUND",
    "Your account has no password. Reload the page, then try again.",
  ],
  // The page did not know about the password, or the session is over.
  ["PASSWORD_REQUIRED", "Reload the page, then try again."],
  ["SESSION_EXPIRED", "Sign out and sign in again, then delete your account."],
  [
    "TEAM_OWNER",
    "You own an active team. Pass each active team to another person, then delete your account.",
  ],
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

const UNKNOWN_ERROR_TEXT = "Something went wrong. Try again.";

/**
 * Whether the server failed or did not answer. The action can still have
 * worked.
 */
export function isServerError({ status }: AuthError) {
  return status >= 500;
}

/**
 * Returns the text that a person sees for an error of the sign-in. Pass a
 * `serverErrorText` when the person needs more help after a server error.
 */
export function getAuthErrorText(
  error: AuthError,
  serverErrorText = UNKNOWN_ERROR_TEXT,
) {
  const { status, code } = error;
  if (status === 429) return "Too many tries. Wait a minute, then try again.";
  if (isServerError(error)) return serverErrorText;
  const text = code && errorTexts.get(code);
  return text || UNKNOWN_ERROR_TEXT;
}

const providerErrorTexts = new Map([
  ["access_denied", "You did not finish the sign-in."],
  [
    // This must not tell whether the address has an account here.
    "account_not_linked",
    "Your email address is not confirmed. Confirm it on the other site. If you also have an account here, choose “Forgot password?” to confirm it here. Then try again.",
  ],
]);

/**
 * Returns the text for an error that GitHub or Google, or the return from
 * there, adds to the address of the page.
 */
export function getProviderErrorText(code: string) {
  return providerErrorTexts.get(code) || "The sign-in did not work. Try again.";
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
 * Saves the password with the code from the email, and signs in. The code shows
 * that the person owns the address, so this also confirms a new account.
 */
export function savePassword({ email, code, password }: SavePasswordParams) {
  // Some email apps copy the digits with spaces.
  const otp = code.replace(/\D/g, "");
  return authClient.emailOtp.resetPassword({ email, otp, password });
}

export { ACCOUNT_PATH, SIGN_IN_PATH } from "./paths.ts";

/**
 * The page that asked for the sign-in, such as the checkout, from the `next`
 * parameter of this page. Only a page of this site counts.
 */
export function getNextPath() {
  const { location } = globalThis;
  if (!location) return null;
  const next = new URLSearchParams(location.search).get(NEXT_PARAM);
  return getLocalPath(next, location.origin);
}

/**
 * Returns the address of another page of the sign-in, which keeps the page that
 * a sign-in returns to.
 */
export function getAuthPath(path: string) {
  return withNext(path, getNextPath());
}

/**
 * Opens the page that asked for the sign-in, or else the account. A new
 * document makes the browser offer to save the password, and Back does not
 * return to the form.
 */
export function openAccount() {
  window.location.replace(getNextPath() ?? ACCOUNT_PATH);
}
