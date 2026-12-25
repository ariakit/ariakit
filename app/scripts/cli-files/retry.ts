/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { setTimeout } from "node:timers/promises";

export interface RetryOptions {
  /** In milliseconds. */
  timeout: number;
  /** The time between two checks, in milliseconds. */
  interval: number;
}

/**
 * Runs a check again after each failure. When it still fails after the timeout,
 * throws the last failure.
 */
export async function retry(
  check: (signal: AbortSignal) => Promise<void>,
  { timeout, interval }: RetryOptions,
) {
  const signal = AbortSignal.timeout(timeout);
  let failure: unknown = new Error("No answer");
  while (true) {
    try {
      return await check(signal);
    } catch (error) {
      // The timeout is no answer to the check.
      if (!signal.aborted) {
        failure = error;
      }
    }
    try {
      await setTimeout(interval, undefined, { signal });
    } catch {
      throw failure;
    }
  }
}
