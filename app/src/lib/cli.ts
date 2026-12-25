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
 * The npm package of the command line and the MCP server, with the npm tag that
 * each command on the site uses.
 */
export const CLI_PACKAGE = "ariakit@latest";

/** Returns a command to copy, such as `npx ariakit@latest add dialog`. */
export function getCliCommand(args: string) {
  return `npx ${CLI_PACKAGE} ${args}`;
}

/**
 * The words that start the MCP server. An editor starts it without a terminal,
 * so `-y` answers the question of npx whether it may download the package.
 */
export const MCP_COMMAND = ["npx", "-y", CLI_PACKAGE, "mcp"] as const;
