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
import { DatabaseSync } from "node:sqlite";
import type { Page } from "@playwright/test";
import { expect as baseExpect } from "@playwright/test";

/**
 * Waits longer than the default 5 seconds. On CI, a page in Safari can take
 * that long until its script asks the server for the account.
 */
export const expect = baseExpect.configure({ timeout: 20_000 });

const localFiles = join(import.meta.dirname, "../../.cloudflare");

// The local servers write each email to a file instead of sending it.
const inbox = join(localFiles, "tmp/email");

// They keep one database file for the preview site and one for production.
const databases = join(localFiles, "state/v3/d1");

export const password = "orchid lantern 7 gravel";

/** The script with which Cloudflare checks that a visitor is a person. */
const checkUrl = "https://challenges.cloudflare.com/**";

// The emails that a test read already. A person can get more than one with the
// same first line.
const readPaths = new Set<string>();

/**
 * Waits for a new email that starts with the given line, and returns its text.
 */
export async function readEmail(firstLine: string) {
  let text = "";
  const findEmail = () => {
    for (const path of globSync(join(inbox, "*/email-text/*.txt"))) {
      if (readPaths.has(path)) continue;
      const content = readFileSync(path, "utf8");
      if (!content.startsWith(firstLine)) continue;
      readPaths.add(path);
      text = content;
    }
    return text;
  };
  await expect.poll(findEmail).not.toBe("");
  return text;
}

type CodePurpose = "sign-in" | "password";

/** Waits for the email to the given address and returns the code in it. */
export async function readCode(
  email: string,
  purpose: CodePurpose = "sign-in",
) {
  const text = await readEmail(
    purpose === "sign-in"
      ? `Enter this code to sign in as ${email}:`
      : `Enter this code to save a new password for ${email}:`,
  );
  return text.match(/^\d{6}$/m)?.[0] ?? "";
}

interface VisitorOptions {
  /** Cloudflare asks the visitor to click in each check. */
  suspicious?: boolean;
  /** The country that Cloudflare tells the server. */
  country?: string;
}

// Each test is a new visitor with a new address, so the tests can run at the
// same time, and a retry does not meet the limits or the account of the first
// try.
export async function createVisitor(
  page: Page,
  { suspicious = false, country }: VisitorOptions = {},
) {
  const id = crypto.randomUUID();
  const [a, b] = crypto.getRandomValues(new Uint8Array(2));
  await page.setExtraHTTPHeaders({
    "cf-connecting-ip": `198.18.${a}.${b}`,
    ...(country && { "cf-ipcountry": country }),
  });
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

/** Waits until the scripts of the page run. Its content shows before that. */
export async function waitForScripts(page: Page) {
  // Astro removes the attribute of the island once it hydrates.
  await page
    .locator("astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
}

/** The button that only the account page has. */
export function getSignOut(page: Page) {
  return page.getByRole("button", { name: "Sign out", exact: true });
}

/**
 * Signs in with an emailed code, on a page with the sign-in. The first sign-in
 * of an address creates its account.
 */
export async function signIn(page: Page, email: string) {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const code = page.getByRole("textbox", { name: "Code" });
  await expect(code).toBeVisible();
  // The last digit sends the form.
  await code.fill(await readCode(email));
}

/** Creates an account, and opens it. */
export async function signUp(page: Page, email: string) {
  await page.goto("/sign-in/");
  await signIn(page, email);
  await expect(getSignOut(page)).toBeVisible();
  // A route turns off the cache of the browser, so each further page would load
  // all of its scripts again.
  await page.unroute(checkUrl);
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

/**
 * Changes the database of the local server that has an account, for what a test
 * cannot do on the page, such as a payment.
 */
export function changeAccount(
  email: string,
  change: (client: DatabaseSync, userId: string) => void,
) {
  for (const path of globSync(join(databases, "*/*.sqlite"))) {
    // This file has no tables of the site.
    if (path.endsWith("metadata.sqlite")) continue;
    using client = new DatabaseSync(path, { timeout: 5000 });
    const user = client
      .prepare("select id from user where email = ?")
      .get(email);
    if (!user) continue;
    change(client, String(user.id));
    return;
  }
  throw new Error("The account is in no local database");
}

/** Gives a license to an account, and returns the id of its purchase. */
export function addPurchase(email: string, license: "personal" | "team") {
  const id = crypto.randomUUID();
  changeAccount(email, (client, userId) => {
    client
      .prepare(
        `insert into purchase
          (id, user_id, license, stripe_account, stripe_payment_id, amount, currency)
          values (?, ?, ?, 'fz-llc', ?, 26700, 'usd')`,
      )
      .run(id, userId, license, `pi_${id}`);
  });
  return id;
}

interface PaymentResult {
  /** The account that paid. */
  buyer: string;
  membershipId: string;
}

/**
 * Leaves the result of a payment for the next page, as the return page does
 * after it asked Stripe.
 */
export async function addPaymentResult(
  page: Page,
  { buyer, membershipId }: PaymentResult,
) {
  let buyerId = "";
  changeAccount(buyer, (_client, userId) => {
    buyerId = userId;
  });
  const value = JSON.stringify({ result: "paid", membershipId, buyerId });
  const { origin } = new URL(page.url());
  await page
    .context()
    .addCookies([
      { name: "plus-flash", value: encodeURIComponent(value), url: origin },
    ]);
}

/** Adds a payment of an account that waits for a bank. */
export function addPendingCheckout(
  email: string,
  license: "personal" | "team",
) {
  changeAccount(email, (client, userId) => {
    client
      .prepare(
        "insert into pending_checkout (session_id, user_id, license) values (?, ?, ?)",
      )
      .run(`cs_${crypto.randomUUID()}`, userId, license);
  });
}

/** Invites an account to a new team, whose owner is gone. */
export function addInvitation(email: string, name: string) {
  const id = crypto.randomUUID();
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  changeAccount(email, (client) => {
    client
      .prepare(
        "insert into purchase (id, license, grant_reason) values (?, 'team', 'A test')",
      )
      .run(id);
    client
      .prepare("insert into team (id, name, purchase_id) values (?, ?, ?)")
      .run(id, name, id);
    client
      .prepare(
        "insert into invitation (id, team_id, email, expires_at) values (?, ?, ?, ?)",
      )
      .run(id, id, email, expiresAt);
  });
}

/** Gives a team to an account, and seats to it and the other accounts. */
export function addTeam(
  name: string,
  [email, ...members]: [string, ...string[]],
) {
  const id = addPurchase(email, "team");
  changeAccount(email, (client, userId) => {
    client
      .prepare(
        "insert into team (id, name, owner_id, purchase_id) values (?, ?, ?, ?)",
      )
      .run(id, name, userId, id);
    for (const address of [email, ...members]) {
      client
        .prepare(
          "insert into seat (id, team_id, user_id) select ?, ?, id from user where email = ?",
        )
        .run(crypto.randomUUID(), id, address);
    }
  });
  return id;
}
