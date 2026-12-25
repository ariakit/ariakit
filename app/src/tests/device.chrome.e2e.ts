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
import type { DeviceCodeAnswer } from "ariakit/protocol";
import { CLIENT_ID } from "ariakit/protocol";
import { test } from "#app/test-utils/fixtures.ts";
import {
  createVisitor,
  fillSignUp,
  mockSession,
  signUpTwo,
} from "./account.e2e-helper.ts";

/** Asks for a code as a program does. */
async function startProgram(
  request: APIRequestContext,
): Promise<DeviceCodeAnswer> {
  const response = await request.post("/api/auth/device/code", {
    headers: {
      "user-agent": "ariakit/3.0.0-beta.1 (Linux)",
      "cf-ipcountry": "BR",
    },
    data: { client_id: CLIENT_ID },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

/** Asks as a program does whether the person allowed the code. */
async function getToken(request: APIRequestContext, code: DeviceCodeAnswer) {
  const response = await request.post("/api/auth/device/token", {
    data: {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code: code.device_code,
      client_id: CLIENT_ID,
    },
  });
  return response.json();
}

function getButtons(page: Page) {
  return {
    allow: page.getByRole("button", { name: "Allow", exact: true }),
    refuse: page.getByRole("button", { name: "Do not allow" }),
  };
}

const warning = "Only allow this if you started it yourself just now.";
const oldCode =
  "This code does not work. It was used, it is too old, or it has a mistake.";
const wrongAccount = "Is this the wrong account?";

test("a person without an account allows a program", async ({
  page,
  request,
}) => {
  const email = await createVisitor(page);
  const code = await startProgram(request);
  await page.goto(code.verification_uri_complete);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await fillSignUp(page, email);

  await expect(page).toHaveURL(code.verification_uri_complete);
  await expect(page.getByText(code.user_code)).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText([
    "Ariakit on Linux",
    "Brazil",
    email,
  ]);
  await expect(page.getByText(warning)).toBeVisible();
  const { allow, refuse } = getButtons(page);
  await allow.click();
  // The buttons are gone, so the result has the focus.
  await expect(page.getByText(/^You allowed it/)).toBeFocused();
  await expect(allow).toBeHidden();
  await expect(refuse).toBeHidden();
  await expect(page.getByText(wrongAccount)).toBeHidden();

  // The program did not ask yet, so the code is still there.
  await page.reload();
  await expect(page.getByText(/^You allowed it/)).toBeVisible();
  await expect(allow).toBeHidden();
  expect(await getToken(request, code)).toHaveProperty("access_token");
  await page.reload();
  await expect(page.getByText(oldCode)).toBeVisible();
  await expect(page.getByText("npx ariakit@beta login")).toBeVisible();
  await page.getByRole("link", { name: "type it again" }).click();
  await expect(page.getByRole("textbox", { name: "Code" })).toBeVisible();
});

test("only the account that opens a code first can answer it", async ({
  page,
  browser,
  request,
}) => {
  // Two accounts take long on CI.
  test.slow();
  await using context = await browser.newContext();
  const otherPage = await context.newPage();
  await signUpTwo(page, otherPage);
  const code = await startProgram(request);
  // A person who types the code can write it like this.
  const { user_code } = code;
  const typed = `${user_code.slice(0, 4)}-${user_code.slice(4)}`.toLowerCase();
  await page.goto(code.verification_uri);
  await page.getByRole("textbox", { name: "Code" }).fill(typed);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(user_code)).toBeVisible();
  await expect(page.getByText(wrongAccount)).toBeVisible();

  await otherPage.goto(code.verification_uri_complete);
  await expect(
    otherPage.getByText("This code is open in another account."),
  ).toBeVisible();
  await expect(otherPage.getByText("Ariakit on Linux")).toBeHidden();
  await expect(getButtons(otherPage).allow).toBeHidden();

  // The person answers in one tab, and then in the other one.
  const secondTab = await page.context().newPage();
  await secondTab.goto(code.verification_uri_complete);
  await getButtons(secondTab).refuse.click();
  await expect(secondTab.getByText(/^You did not allow it/)).toBeFocused();
  await getButtons(page).allow.click();
  await expect(page.getByText(/^You did not allow it/)).toBeFocused();
  // The person still needs the steps to use another account.
  await expect(page.getByText(wrongAccount)).toBeVisible();
  await otherPage.reload();
  await expect(
    otherPage.getByText(/^This code was answered in another account/),
  ).toBeVisible();
  expect(await getToken(request, code)).toMatchObject({
    error: "access_denied",
  });
});

test("the page says what to do after each problem", async ({ page }) => {
  await mockSession(page);
  await page.goto("/device/?user_code=ABCDEFGH");
  await expect(page.getByText(oldCode)).toBeVisible();

  // This stands in for the server. Nobody knows where this program runs.
  let status = 429;
  await page.route("**/api/auth/device?*", (route) =>
    route.fulfill({ status, json: { status: "pending", scope: "{}" } }),
  );
  await page.reload();
  await expect(page.getByText(/^Too many tries/)).toBeVisible();
  status = 500;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("We could not load this sign-in.")).toBeVisible();
  status = 200;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("definition")).toHaveText([
    "Ariakit",
    "ada@example.com",
  ]);

  const { allow, refuse } = getButtons(page);
  const answer = Promise.withResolvers<void>();
  await page.route(
    "**/api/auth/device/approve",
    async (route) => {
      await answer.promise;
      await route.abort();
    },
    { times: 1 },
  );
  await allow.click();
  // The person can send only one answer at a time.
  await expect(refuse).toBeDisabled();
  answer.resolve();
  await expect(page.getByText(/^We do not know if this worked/)).toBeVisible();
  // The person signed out in another browser at the same moment. This answer
  // comes from the server, which knows no session here.
  await allow.click();
  await expect(page.getByText(/^You are signed out/)).toBeVisible();

  // Something in front of the server refuses the answer. Then it arrives, and
  // the program takes it at once, so the code is gone.
  let approveStatus = 403;
  await page.route("**/api/auth/device/approve", (route) =>
    route.fulfill({ status: approveStatus, json: {} }),
  );
  await allow.click();
  await expect(page.getByText("This did not work. Try again.")).toBeVisible();
  approveStatus = 200;
  status = 400;
  await allow.click();
  await expect(page.getByText(/^You allowed it/)).toBeFocused();
});
