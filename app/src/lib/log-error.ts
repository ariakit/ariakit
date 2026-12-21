/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { DrizzleQueryError } from "drizzle-orm";

/**
 * Logs an error without personal data. The message of a failed query has the
 * values of the query, such as a password hash, so the log gets the message of
 * the database instead.
 */
export function logError(message: string, error?: unknown) {
  const reason = error instanceof DrizzleQueryError ? error.cause : error;
  const text =
    reason instanceof Error ? `${message} ${reason.message}` : message;
  console.error(text.replace(/\S+@\S+/g, "(email address)"));
}
