/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
export const BOT_CHECK_FAILED = "VERIFICATION_FAILED";

/** The page shows another account than the one that is signed in now. */
export const ACCOUNT_CHANGED = "ACCOUNT_CHANGED";

export interface AuthError {
  status: number;
  code?: string;
}

const errorTexts = new Map([
  ["INVALID_EMAIL", "Enter an email address, such as ada@example.com."],
  [
    "INVALID_EMAIL_OR_PASSWORD",
    "The email address or the password is not correct.",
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
  ["INVALID_OTP", "This code is not correct or does not work anymore."],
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
function isServerError({ status }: AuthError) {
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
    "Your email address is not confirmed on that site. Confirm it there, or continue with your email address here.",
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
