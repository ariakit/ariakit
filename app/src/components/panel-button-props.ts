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
 * The props of a button in the panel of a preview card. The panel and its parts
 * are square, and their buttons keep round corners.
 */
export const panelButtonProps = {
  $rounded: "lg",
  $forceRounded: true,
} as const;

/** The props of a button beside the main one. */
export const panelOutlineButtonProps = {
  ...panelButtonProps,
  $border: true,
  $borderType: "inset",
  $edgeWeight: 20,
} as const;
