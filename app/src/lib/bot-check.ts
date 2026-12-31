/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/**
 * The requests that try a password or send an email. Each one needs a new token
 * from the bot check, because a token works once.
 */
export const botCheckedPaths = [
  "/sign-in/email",
  "/email-otp/send-verification-otp",
  "/email-otp/request-password-reset",
];

/** The request header that Better Auth reads the token from. */
export const BOT_CHECK_HEADER = "x-captcha-response";

/** The field of a form with the token. The server copies it to the header. */
export const BOT_CHECK_FIELD = "bot-check";
