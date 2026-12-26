/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { INSTALL_MARKDOWN_PATH } from "./paths.ts";

export interface GetExamplePromptParams {
  /** The title of the example, such as `Side Sheet`. */
  title: string;
  /** The name of the example in the CLI, such as `dialog/side-sheet`. */
  name: string;
  /** The address of the site, whose install guide the agent can follow. */
  site: string | URL;
}

/**
 * Returns the prompt that asks an agent to use an example. The person pastes it
 * into their agent and writes what they want at its end.
 */
export function getExamplePrompt({
  title,
  name,
  site,
}: GetExamplePromptParams) {
  const guide = new URL(INSTALL_MARKDOWN_PATH, site).href;
  return `Use the Ariakit example "${title}" (${name}) in this app. Read it with the Ariakit MCP server, and add the UI components that it uses. If you do not have this server, follow ${guide} to set it up, and then ask me to send this prompt again in a new session.

What I want: `;
}
