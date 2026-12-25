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
 * Returns the system of a program from a header such as
 * `User-Agent: ariakit/3.0.0 (macOS)`. People read it before they allow a
 * sign-in, and anyone can send the header, so other texts do not count.
 */
export function getProgramSystem(userAgent: string | null | undefined) {
  return userAgent?.match(/^ariakit\/\S+ \((macOS|Windows|Linux)\)$/)?.[1];
}

/** The name of a program on a machine, as people read it. */
export function getProgramName(system: string | undefined) {
  return system ? `Ariakit on ${system}` : "Ariakit";
}
