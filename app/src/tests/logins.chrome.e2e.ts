/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { createVisitor, mockSession, signUp } from "./account.e2e-helper.ts";
import { getToken, startProgram } from "./program.e2e-helper.ts";

/** Signs in a program with the account of the page. */
async function signInProgram(
  page: Page,
  request: APIRequestContext,
  system: string,
) {
  const code = await startProgram(request, system);
  await page.goto(code.verification_uri_complete);
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await expect(page.getByText(/^You allowed it/)).toBeVisible();
  const answer = await getToken(request, code, system);
  expect(answer).toHaveProperty("access_token");
}

test("a person signs out programs on the account page", async ({
  page,
  request,
}) => {
  await signUp(page, await createVisitor(page));
  const heading = page.getByRole("heading", {
    name: "Ariakit on your machines",
  });
  // The licenses show here, so the machines had their time too.
  await expect(heading).toBeHidden();
  await signInProgram(page, request, "Linux");
  await signInProgram(page, request, "macOS");
  await page.goto("/plus/");
  await expect(heading).toBeVisible();
  const getMachine = (name: string) =>
    page.getByRole("listitem").filter({ hasText: name });
  const linux = getMachine("Ariakit on Linux");
  const mac = getMachine("Ariakit on macOS");
  await expect(mac).toBeVisible();
  await expect(linux).toContainText(/Signed in on \w+ \d+, \d{4}/);
  await expect(linux).toContainText(/Last used on \w+ \d+, \d{4}/);

  await page.route(
    "**/api/plus/logins",
    (route) => {
      if (route.request().method() === "POST") return route.abort();
      return route.fallback();
    },
    { times: 1 },
  );
  await linux.getByRole("button", { name: "Sign out" }).click();
  await expect(linux.getByRole("alert")).toHaveText(
    "We do not know if this worked. Reload the page to check.",
  );
  await linux.getByRole("button", { name: "Sign out" }).click();
  // The button is gone, so the result has the focus.
  await expect(
    page.getByText(/^Ariakit on Linux \(.+\) is signed out\.$/),
  ).toBeFocused();
  await expect(linux).toBeHidden();
  await page.reload();
  await expect(mac).toBeVisible();
  await expect(linux).toBeHidden();

  await mac.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByText(/^Ariakit on macOS \(.+\) is signed out\.$/),
  ).toBeFocused();
  await expect(mac).toBeHidden();
});

test("a person tells apart two machines with the same system", async ({
  page,
}) => {
  await mockSession(page);
  await page.route("**/api/plus/account", (route) =>
    route.fulfill({
      json: { personal: false, teams: [], invitations: [], billing: false },
    }),
  );
  let logins = [9, 16].map((hour) => {
    const time = new Date(2026, 11, 1, hour, 30).getTime();
    return {
      id: `${hour}`,
      system: "macOS",
      createdAt: time,
      lastUsedAt: time,
    };
  });
  await page.route("**/api/plus/logins", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { logins } });
    }
    const { id } = route.request().postDataJSON();
    logins = logins.filter((login) => login.id !== id);
    return route.fulfill({ json: {} });
  });
  await page.goto("/plus/");
  const second = "Ariakit on macOS (signed in on December 1, 2026 at 4:30 PM)";
  const machines = page
    .getByRole("listitem")
    .filter({ hasText: "Ariakit on macOS" });
  await expect(machines).toHaveCount(2);
  await page.getByRole("button", { name: `Sign out ${second}` }).click();
  await expect(page.getByText(`${second} is signed out.`)).toBeFocused();
  await expect(machines).toHaveText(
    /^Ariakit on macOSSigned in on December 1, 2026 at 9:30 AM/,
  );
});
