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
 * The message of a log with the reason of an error, and without personal data.
 * The message of a failed query has the values of the query, such as a password
 * hash, so the log gets the message of the database instead.
 *
 * The reason is part of the text, because the logs of a Worker show only the
 * stack of an error object, without its message.
 */
function getLogText(message: string, error: unknown) {
  const reason = error instanceof DrizzleQueryError ? error.cause : error;
  const text =
    reason instanceof Error ? `${message} ${reason.message}` : message;
  return text.replace(/\S+@\S+/g, "(email address)");
}

/** Logs an error with its reason and without personal data. */
export function logError(message: string, error?: unknown) {
  console.error(getLogText(message, error));
}

/** Logs a warning with its reason and without personal data. */
export function logWarning(message: string, error: unknown) {
  console.warn(getLogText(message, error));
}
