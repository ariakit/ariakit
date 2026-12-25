/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { requires } from "./cli-version.ts";
import { CLI_PACKAGE, MCP_COMMAND } from "./cli.ts";
import type { InstallBlock, InstallSection } from "./install.ts";
import { getInstallGuide, getInstallMarkdown } from "./install.ts";

const site = "https://ariakit.test";
const guide = getInstallGuide(site);
const markdown = getInstallMarkdown(site);
const sections: InstallSection[] = [
  guide.start.terminal,
  guide.start.agent,
  ...guide.sections,
];
const parts = sections.flatMap((section) => {
  return [section, ...(section.tabs ?? []), ...(section.parts ?? [])];
});

function getBlocks<T extends "code" | "link">(type: T) {
  const isType = (
    block: InstallBlock,
  ): block is Extract<InstallBlock, { type: T }> =>
    typeof block !== "string" && block.type === type;
  return parts.flatMap((part) => part.blocks.filter(isType));
}

test("each command and each setting names the package with its npm tag", () => {
  const code = getBlocks("code").filter((block) => block.language !== "text");
  expect(code.length).toBeGreaterThan(10);
  for (const block of code) {
    expect(block.code).toContain(CLI_PACKAGE);
  }
  // The package without the tag would install the last stable version.
  const names = markdown.match(/(?<=npx (?:-y )?)ariakit\S*/g) ?? [];
  expect(new Set(names)).toEqual(new Set([CLI_PACKAGE]));
});

test("JSON settings start the MCP server", () => {
  const settings = getBlocks("code").filter(
    (block) => block.language === "json",
  );
  expect(settings).toHaveLength(3);
  for (const { code } of settings) {
    const { command, args } = JSON.parse(code).mcpServers.ariakit;
    expect([command, ...args]).toEqual([...MCP_COMMAND]);
  }
});

test("the links of the editors hold the same server", () => {
  const [grokBuild, vsCode] = getBlocks("link").map(
    (link) => new URL(link.href),
  );
  expect(grokBuild?.searchParams.get("name")).toBe("ariakit");
  const config = grokBuild?.searchParams.get("config") ?? "";
  const server = { type: "stdio", command: "npx", args: MCP_COMMAND.slice(1) };
  expect(JSON.parse(atob(config))).toEqual(server);
  const query = decodeURIComponent(vsCode?.search.slice(1) ?? "");
  expect(JSON.parse(query)).toEqual({ name: "ariakit", ...server });
});

test("the page names the versions that the CLI needs", () => {
  const titles = new Map([
    ["react", "React"],
    ["tailwindcss", "Tailwind CSS"],
    ["typescript", "TypeScript"],
  ]);
  for (const [name, range] of Object.entries(requires)) {
    const version = range.replace(">=", "");
    expect(markdown).toContain(`- ${titles.get(name)} ${version} or later\n`);
  }
});

test("ids are unique, and the page links to ids that exist", () => {
  const ids = parts.map((part) => part.id);
  expect(new Set(ids).size).toBe(ids.length);
  const text = JSON.stringify(guide);
  const targets = Array.from(text.matchAll(/\]\(#([^)]+)\)/g), ([, id]) => id);
  expect(targets).toContain("sign-in");
  for (const id of targets) {
    expect(ids).toContain(id);
  }
});

test("the Markdown has absolute links and no prompt for the agent", () => {
  expect(markdown).toContain(`[Dialog](${site}/react/recipes/dialog/)`);
  expect(markdown).not.toMatch(/\]\(\//);
  expect(markdown).not.toContain("/install.md");
});

test("the Markdown shows each part under a heading of its own", () => {
  const titles = markdown.match(/(?<=^##+ ).+$/gm);
  const { agent } = guide.start;
  expect(titles).toEqual(
    parts.filter((part) => part.id !== agent.id).map((part) => part.title),
  );
});
