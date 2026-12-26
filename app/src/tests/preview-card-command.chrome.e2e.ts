/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import type { NamesAnswer } from "ariakit/protocol";
import { getCliCommand } from "#app/lib/cli.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// The command is with the code, which comes from Code Block.
test.skip(...withoutPlus);

const newExampleNote = "The CLI gets this example with the next release.";

const names: NamesAnswer["names"] = {
  navigation: "add",
  "navigation/custom-current-link": "read",
  "ui/nav": "add",
};

// The names depend on the last release, so the test answers in place of the
// server. Returns the requests, which the page adds to.
async function routeNames(page: Page, names: NamesAnswer["names"] | null) {
  const requests: string[] = [];
  await page.route("**/api/cli/v1/names", (route) => {
    requests.push(route.request().url());
    if (!names) return route.fulfill({ status: 500 });
    const answer: NamesAnswer = { version: "2027-01-14", commit: null, names };
    return route.fulfill({ json: answer });
  });
  return requests;
}

function getCard(page: Page, name: string) {
  return page.getByRole("region", { name, exact: true });
}

async function getCodeButton(card: Locator) {
  await card.scrollIntoViewIfNeeded();
  // The button does nothing before the card hydrates.
  await expect(card.locator("astro-island").first()).not.toHaveAttribute("ssr");
  return card.getByRole("button", { name: "Get code" });
}

async function openCode(card: Locator) {
  const button = await getCodeButton(card);
  await button.click();
}

async function openCodeWithNames(page: Page, card: Locator) {
  const response = page.waitForResponse("**/api/cli/v1/names");
  await openCode(card);
  await expect(card.getByRole("tabpanel")).toContainText("export default");
  await response;
  // The page needs a moment to show what the answer allows.
  await flushFrames(page);
}

function getCommand(container: Locator) {
  return container.getByRole("button", { name: "npx" });
}

test("the code of an example has a button that copies its command", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests = await routeNames(page, names);
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = getCard(page, "Navigation");
  await openCode(card);
  const command = getCliCommand("add navigation");
  await card.getByRole("button", { name: `Copy ${command}` }).click();
  await expect(card.getByRole("button", { name: "Copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(command);

  // The CLI only shows the docs of this example.
  const readOnly = getCard(page, "Custom Current Link");
  await readOnly.scrollIntoViewIfNeeded();
  await expect(
    readOnly.getByRole("button", { name: "Copy link" }),
  ).toBeVisible();
  await expect(getCommand(readOnly)).toHaveCount(0);
  await expect(readOnly.getByText(newExampleNote)).toHaveCount(0);

  // This one came after the last release.
  const newExample = getCard(page, "Compact Rows");
  await newExample.scrollIntoViewIfNeeded();
  await expect(newExample.getByText(newExampleNote)).toBeVisible();
  await expect(getCommand(newExample)).toHaveCount(0);
  expect(requests).toHaveLength(1);
});

test("the code dialog of an example has its command", async ({ page }) => {
  await routeNames(page, { "combobox-group": "add" });
  await gotoAndSettle(page, "/react/components/getting-started/");
  await openCode(getCard(page, "Combobox Group"));
  const dialog = page.getByRole("dialog", { name: "Combobox Group" });
  await expect(getCommand(dialog)).toBeVisible();
});

test("the code dialog loads the names again after a failure", async ({
  page,
}) => {
  await routeNames(page, null);
  await gotoAndSettle(page, "/react/components/getting-started/");
  const button = await getCodeButton(getCard(page, "Combobox Group"));
  const dialog = page.getByRole("dialog", { name: "Combobox Group" });
  const response = page.waitForResponse("**/api/cli/v1/names");
  // With the keyboard, no pointer over the button loads the names.
  await button.press("Enter");
  await expect(dialog.getByRole("tabpanel")).toContainText("export default");
  await response;
  await flushFrames(page);
  await expect(getCommand(dialog)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await routeNames(page, { "combobox-group": "add" });
  await button.press("Enter");
  await expect(getCommand(dialog)).toBeVisible();
});

test("the code has no command before the first release", async ({ page }) => {
  const requests = await routeNames(page, {});
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = getCard(page, "Navigation");
  await openCodeWithNames(page, card);
  await expect(getCommand(card)).toHaveCount(0);
  await expect(card.getByText(newExampleNote)).toHaveCount(0);
  expect(requests).toHaveLength(1);
});

test("the command shows as soon as the names load after a failure", async ({
  page,
}) => {
  await routeNames(page, null);
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = getCard(page, "Navigation");
  await openCodeWithNames(page, card);
  await expect(getCommand(card)).toHaveCount(0);
  await expect(card.getByText(newExampleNote)).toHaveCount(0);

  await routeNames(page, names);
  // The names load again when the person wants the code of another example.
  const button = await getCodeButton(getCard(page, "Custom Current Link"));
  await button.hover();
  await expect(getCommand(card)).toBeVisible();
});

test("a Solid example has no command", async ({ page }) => {
  const requests = await routeNames(page, { "components/separator": "add" });
  await gotoAndSettle(page, "/solid/components/separator/");
  const card = getCard(page, "Separator");
  await openCode(card);
  await expect(card.getByRole("tabpanel")).toContainText("export default");
  await expect(getCommand(card)).toHaveCount(0);
  await expect(card.getByText(newExampleNote)).toHaveCount(0);
  expect(requests).toHaveLength(0);
});
