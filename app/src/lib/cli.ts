/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Client } from "ariakit/protocol";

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

/**
 * Whether the examples of the site show the commands of the CLI. While it is
 * off, the list of names for the site is empty. The CLI works in both cases,
 * and a release can still read which version the server has.
 */
export const isCliPublic: boolean = true;

/** Whether the MCP server needs Ariakit Plus. */
export const mcpNeedsPlus: boolean = false;

/**
 * Returns the system of a program from a header such as
 * `User-Agent: ariakit/3.0.0 (macOS)`. People read it before they allow a
 * sign-in, and anyone can send the header, so other texts do not count.
 */
export function getCliSystem(userAgent: string | null | undefined) {
  return userAgent?.match(/^ariakit\/\S+ \((macOS|Windows|Linux)\)$/)?.[1];
}

/** The name of a client, as people read it. */
export function getClientName(client?: Client) {
  if (client === "cli") return "Ariakit CLI";
  if (client === "mcp") return "Ariakit MCP server";
  return "Ariakit";
}

/**
 * The name of a program on a machine, as people read it. All clients on a
 * machine share one login, so a login has no client.
 */
export function getClientNameOnSystem(system?: string, client?: Client) {
  const name = getClientName(client);
  return system ? `${name} on ${system}` : name;
}
