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
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

test("the page and its Markdown have the same commands", async ({ page }) => {
  await gotoAndSettle(page, "/install/");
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
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoAndSettle(page, "/install/");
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

// Remove the next two tests with the first beta, when other pages link to the
// page.
test("search engines leave the page out", async ({ page }) => {
  await page.goto("/install/");
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    "noindex",
  );
});

test("search engines leave the Markdown out", async ({ request }) => {
  const response = await request.get("/install.md");
  const headers = response.headers();
  // Each file of the built site has this header. The dev server doesn't read
  // `public/_headers`.
  test.skip(!process.env.CI && !headers["x-frame-options"], "No built site");
  expect(headers["x-robots-tag"]).toBe("noindex");
});
