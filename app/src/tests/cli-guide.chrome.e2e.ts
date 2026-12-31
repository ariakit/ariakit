/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { MCP_COMMAND } from "#app/lib/cli.ts";
import { CLI_GUIDE_PATH } from "#app/lib/paths.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

test("the page and its Markdown have the same commands", async ({ page }) => {
  await gotoAndSettle(page, CLI_GUIDE_PATH);
  const response = await page.request.get("/install.md");
  expect(response.headers()["content-type"]).toContain("text/markdown");
  const markdown = await response.text();
  const main = page.getByRole("main");
  // The panels of the other tabs are in the page too, but hidden.
  const blocks = await main.locator("pre").allTextContents();
  const texts = blocks.map((text) => text.trim());
  // Only a person needs the prompt, which sends an agent to the Markdown.
  const promptPattern = / https?:\/\/\S+\/install\.md$/;
  expect(texts.filter((text) => promptPattern.test(text))).toHaveLength(1);
  const commands = texts.filter((text) => !promptPattern.test(text));
  const fences = Array.from(
    markdown.matchAll(/^```\w+\n([^]*?)\n```$/gm),
    ([, code]) => code,
  );
  expect(fences.length).toBeGreaterThan(10);
  expect(commands).toEqual(fences);
  const links = main.getByRole("link", {
    name: /^Add to /,
    includeHidden: true,
  });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    const href = await link.getAttribute("href");
    expect(markdown).toContain(`[${await link.textContent()}](${href})`);
  }
});

test("copies the command of an editor from its tab", async ({
  context,
  page,
}) => {
  test.skip(...withoutPlus);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoAndSettle(page, CLI_GUIDE_PATH);
  const editors = page.getByRole("tablist", { name: "Editors" });
  await editors.scrollIntoViewIfNeeded();
  // The tabs ignore clicks until they hydrate, and Astro removes the ssr
  // attribute of their island then.
  await expect(
    page.locator("astro-island:not([ssr])").filter({ has: editors }),
  ).toHaveCount(1);
  await editors.getByRole("tab", { name: "OpenCode" }).click();
  const panel = page.getByRole("tabpanel", { name: "OpenCode" });
  await panel.getByRole("button", { name: "Copy" }).click();
  await expect(panel.getByRole("button", { name: "Copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.trim()).toBe(
    `opencode mcp add ariakit --global -- ${MCP_COMMAND.join(" ")}`,
  );
});

test("the footer and the site navigation link to the guide", async ({
  page,
}) => {
  await gotoAndSettle(page, "/");
  const name = "CLI and MCP Server";
  const footer = page.getByRole("navigation", { name: "Footer" });
  await footer.getByRole("link", { name }).click();
  await expect(page).toHaveURL(CLI_GUIDE_PATH);
  const navigation = page.getByRole("navigation", { name: "Site" });
  await expect(
    navigation.getByRole("group", { name: "Guides" }).getByRole("link", {
      name,
    }),
  ).toHaveAttribute("aria-current", "page");
});

test("search engines can find the page and its Markdown", async ({ page }) => {
  await page.goto(CLI_GUIDE_PATH);
  await expect(page.locator("meta[name=robots]")).toHaveCount(0);
  const response = await page.request.get("/install.md");
  // Only a built site has the headers of `public/_headers`.
  expect(response.headers()["x-robots-tag"]).toBeUndefined();
});
