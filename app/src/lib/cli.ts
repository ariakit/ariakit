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

/** An older `ariakit` must update before it can do anything else. */
export const OLDEST_CLI = "3.0.0-beta.0";

/**
 * An older `ariakit` does not know that a component can need Ariakit Plus. It
 * takes a file without its text for one that is gone, and removes it.
 */
export const OLDEST_CLI_WITH_PLUS_PARTS = "3.0.0-beta.2";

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

/** The numbers of a version. A version comes after all of its betas. */
function getVersionNumbers(version: string) {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/);
  return match?.slice(1).map((part) => (part ? Number(part) : Infinity));
}

/**
 * Whether the header `User-Agent` is of an `ariakit` before this version. Other
 * headers are not of our program, so there is nothing to update.
 */
export function isOlderCli(userAgent: string | null, version: string) {
  const [, cliVersion = ""] = userAgent?.match(/^ariakit\/(\S+)/) ?? [];
  const numbers = getVersionNumbers(cliVersion);
  const otherNumbers = getVersionNumbers(version) ?? [];
  if (!numbers) return false;
  for (const [i, other] of otherNumbers.entries()) {
    const number = numbers[i] ?? 0;
    if (number !== other) return number < other;
  }
  return false;
}
