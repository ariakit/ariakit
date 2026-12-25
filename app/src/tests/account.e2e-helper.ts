/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect as baseExpect } from "@playwright/test";

/**
 * Waits longer than the default 5 seconds. On CI, a page in Safari can take
 * that long until its script asks the server for the account.
 */
export const expect = baseExpect.configure({ timeout: 20_000 });

// The local servers write each email to a file instead of sending it.
const inbox = join(import.meta.dirname, "../../.cloudflare/tmp/email");

export const password = "orchid lantern 7 gravel";

/** The script with which Cloudflare checks that a visitor is a person. */
const checkUrl = "https://challenges.cloudflare.com/**";

/** Waits for an email that starts with the given line, and returns its text. */
export async function readEmail(firstLine: string) {
  let text = "";
  const findEmail = () => {
    text =
      globSync(join(inbox, "*/email-text/*.txt"))
        .map((path) => readFileSync(path, "utf8"))
        .find((text) => text.startsWith(firstLine)) ?? "";
    return text;
  };
  await expect.poll(findEmail).not.toBe("");
  return text;
}

/**
 * Waits for the email to the given address and returns the code in it.
 */
export async function readCode(email: string) {
  const text = await readEmail(
    `Enter this code to confirm ${email} and save your password:`,
  );
  return text.match(/^\d{6}$/m)?.[0] ?? "";
}

interface VisitorOptions {
  /** Cloudflare asks the visitor to click in each check. */
  suspicious?: boolean;
}

// Each test is a new visitor with a new address, so the tests can run at the
// same time, and a retry does not meet the limits or the account of the first
// try.
export async function createVisitor(
  page: Page,
  { suspicious = false }: VisitorOptions = {},
) {
  const id = crypto.randomUUID();
  const [a, b] = crypto.getRandomValues(new Uint8Array(2));
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `198.18.${a}.${b}` });
  // The real check needs seconds on CI, and these tests need many of them.
  await page.route(checkUrl, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(element, options) {
          const pass = () => options.callback("XXXX.DUMMY.TOKEN.XXXX");
          if (!${suspicious}) return pass();
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = "I am human";
          button.onclick = pass;
          element.append(button);
          options["before-interactive-callback"]();
        },
        remove() {},
      };`,
    }),
  );
  return `${id}@example.com`;
}

/** Creates an account with a confirmed address, on the page for it. */
export async function fillSignUp(page: Page, email: string) {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("textbox", { name: "Code" }).fill(await readCode(email));
  // A route turns off the cache of the browser, so each further page would load
  // all of its scripts again. After the code, no page has the check.
  await page.unroute(checkUrl);
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Creates an account with a confirmed address, and opens it. */
export async function signUp(page: Page, email: string) {
  await page.goto("/sign-up/");
  await fillSignUp(page, email);
  await expect(
    page.getByText("You do not have Ariakit Plus yet."),
  ).toBeVisible();
}

/** Creates two accounts at the same time, because each one takes seconds. */
export async function signUpTwo(page: Page, otherPage: Page) {
  const signUpNew = async (page: Page) => {
    const email = await createVisitor(page);
    await signUp(page, email);
    return email;
  };
  return Promise.all([signUpNew(page), signUpNew(otherPage)]);
}

/** Signs in without an account, for a page whose answers a test mocks. */
export async function mockSession(page: Page) {
  const now = new Date().toISOString();
  const dates = { createdAt: now, updatedAt: now };
  const user = { id: "ada", email: "ada@example.com", emailVerified: true };
  await page.route("**/api/auth/get-session*", (route) =>
    route.fulfill({
      json: {
        session: { id: "1", userId: user.id, expiresAt: now, ...dates },
        user: { ...user, name: "", ...dates },
      },
    }),
  );
  return user;
}
