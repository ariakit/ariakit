/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** The seats and pending invitations that a team can have together. */
export const TEAM_SIZE = 10;

/** The two licenses of Ariakit Plus. A team license is for a whole team. */
export const licenses = ["personal", "team"] as const;

export type License = (typeof licenses)[number];

export function isLicense(value: unknown): value is License {
  return licenses.some((license) => license === value);
}
