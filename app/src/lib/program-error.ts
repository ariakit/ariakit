/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ErrorAnswer } from "ariakit/protocol";

/** Ends a request of a program with an error of the contract. */
export class ProgramError extends Error {
  readonly answer: ErrorAnswer;
  readonly headers?: Record<string, string>;

  constructor(answer: ErrorAnswer, headers?: Record<string, string>) {
    super(answer.message);
    this.answer = answer;
    this.headers = headers;
  }
}
