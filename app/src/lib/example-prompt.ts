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

/**
 * Returns the end of a prompt: how to get the server, and the place where the
 * person writes what they want.
 */
function getPromptEnd(site: string | URL) {
  const guide = new URL(INSTALL_MARKDOWN_PATH, site).href;
  return `If you do not have this server, follow ${guide} to set it up, and then ask me to send this prompt again in a new session.

What I want: `;
}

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
  return `Use the Ariakit example "${title}" (${name}) in this app. Read it with the Ariakit MCP server, and add the UI components that it uses. ${getPromptEnd(site)}`;
}

export interface GetRecipePromptParams {
  /** The title of the component, such as `Checkbox`. */
  title: string;
  /** The name of its recipe in the CLI, such as `checkbox`. */
  name: string;
  /** The address of the site, whose install guide the agent can follow. */
  site: string | URL;
}

/**
 * Returns the prompt that asks an agent to choose an example of a recipe, and
 * to use it. See `getExamplePrompt`.
 */
export function getRecipePrompt({ title, name, site }: GetRecipePromptParams) {
  return `Use an Ariakit ${title} example in this app. List the "${name}" examples with the Ariakit MCP server, read the one that fits best, and add the UI components that it uses. ${getPromptEnd(site)}`;
}
