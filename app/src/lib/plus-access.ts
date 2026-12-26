/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { isObject } from "@ariakit/utils";

/** The address that tells whether a person has Ariakit Plus. */
export const PLUS_ACCESS_PATH = "/api/plus/access";

const plusAccesses = ["signedOut", "none", "plus"] as const;

/** Whether a person has Ariakit Plus, or has no account that says it. */
export type PlusAccess = (typeof plusAccesses)[number];

export interface PlusAccessAnswer {
  access: PlusAccess;
}

export function isPlusAccessAnswer(value: unknown): value is PlusAccessAnswer {
  if (!isObject(value)) return false;
  return plusAccesses.some((access) => access === value.access);
}
