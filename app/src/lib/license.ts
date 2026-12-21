/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** The two licenses of Ariakit Plus. A team license is for up to 10 people. */
export const licenses = ["personal", "team"] as const;

export type License = (typeof licenses)[number];

export function isLicense(value: unknown): value is License {
  return licenses.some((license) => license === value);
}
