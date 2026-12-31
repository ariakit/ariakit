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
import { expect as baseExpect, test } from "@playwright/test";

/**
 * Waits longer than the default 5 seconds. On CI, a page in Safari can take
 * that long until its script asks the server for the account.
 */
export const expect = baseExpect.configure({ timeout: 20_000 });

// The local servers write each email to a file instead of sending it.
const inbox = join(import.meta.dirname, "../../.cloudflare/tmp/email");

// Cloudflare's local servers have this API for their own tool, which is at
// /cdn-cgi/local/explorer/.
const databaseApi = "/cdn-cgi/local/explorer/api/d1/database";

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
  // Astro removes the attribute of the island once it hydrates. The top bar has
  // islands too.
  await page
    .getByRole("main")
    .locator("astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
}

/** Opens the menu of the person in the corner of the top bar. */
export async function openPersonMenu(page: Page) {
  await page
    .getByRole("banner")
    .getByRole("button", { name: /, your account$/ })
    .click();
}

/** Opens the menu with what people do rarely with their account. */
export async function openMoreActions(page: Page) {
  await page.getByRole("button", { name: "More actions" }).click();
}

export async function deleteAccount(page: Page) {
  await openMoreActions(page);
  await clickMenuItem(page, "Delete account…");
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
 * Clicks an item of a menu that just opened. Playwright waits until the menu
 * stops moving, and can then scroll the page right before the click. The menu
 * follows its button one frame later, so the click could miss the item.
 */
export function clickMenuItem(page: Page, name: string | RegExp) {
  return page.getByRole("menuitem", { name }).click({ scroll: "none" });
}

interface DatabaseAnswer {
  result: Array<{
    uuid: string;
    results: { columns: string[]; rows: unknown[][] };
  }>;
}

async function callDatabaseApi(path = "", body?: object) {
  const { baseURL } = test.info().project.use;
  const response = await fetch(new URL(databaseApi + path, baseURL), {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${response.status} ${response.url}: ${text}`);
  }
  const answer: DatabaseAnswer = await response.json();
  return answer.result;
}

/**
 * Finds an account in the database of the local server, for what a test cannot
 * do on the page, such as a payment. The server runs the queries, because a
 * write of another process locks the file of the database, and a request of a
 * page fails at that moment.
 */
export async function openAccount(email: string) {
  for (const { uuid } of await callDatabaseApi()) {
    const query = async (sql: string, ...values: Array<string | number>) => {
      // The API takes only text. A column for numbers stores it as a number.
      const params = values.map(String);
      const [answer] = await callDatabaseApi(`/${uuid}/raw`, { sql, params });
      const { columns = [], rows = [] } = answer?.results ?? {};
      return rows.map((row) =>
        Object.fromEntries(columns.map((name, index) => [name, row[index]])),
      );
    };
    const [user] = await query("select id from user where email = ?", email);
    if (user) return { userId: String(user.id), query };
  }
  throw new Error("The account is in no local database");
}

/** Gives a license to an account, and returns the id of its purchase. */
export async function addPurchase(email: string, license: "personal" | "team") {
  const id = crypto.randomUUID();
  const { userId, query } = await openAccount(email);
  await query(
    `insert into purchase
      (id, user_id, license, stripe_account, stripe_payment_id, amount, currency)
      values (?, ?, ?, 'fz-llc', ?, 26700, 'usd')`,
    id,
    userId,
    license,
    `pi_${id}`,
  );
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
  const { userId: buyerId } = await openAccount(buyer);
  const value = JSON.stringify({ result: "paid", membershipId, buyerId });
  const { origin } = new URL(page.url());
  await page
    .context()
    .addCookies([
      { name: "plus-flash", value: encodeURIComponent(value), url: origin },
    ]);
}

/** Adds a payment of an account that waits for a bank. */
export async function addPendingCheckout(
  email: string,
  license: "personal" | "team",
) {
  const { userId, query } = await openAccount(email);
  await query(
    "insert into pending_checkout (session_id, user_id, license) values (?, ?, ?)",
    `cs_${crypto.randomUUID()}`,
    userId,
    license,
  );
}

/** Invites an account to a new team, whose owner is gone. */
export async function addInvitation(email: string, name: string) {
  const id = crypto.randomUUID();
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const { query } = await openAccount(email);
  await query(
    "insert into purchase (id, license, grant_reason) values (?, 'team', 'A test')",
    id,
  );
  await query(
    "insert into team (id, name, purchase_id) values (?, ?, ?)",
    id,
    name,
    id,
  );
  await query(
    "insert into invitation (id, team_id, email, expires_at) values (?, ?, ?, ?)",
    id,
    id,
    email,
    expiresAt,
  );
}

/** Gives a team to an account, and seats to it and the other accounts. */
export async function addTeam(
  name: string,
  [email, ...members]: [string, ...string[]],
) {
  const id = await addPurchase(email, "team");
  const { userId, query } = await openAccount(email);
  await query(
    "insert into team (id, name, owner_id, purchase_id) values (?, ?, ?, ?)",
    id,
    name,
    userId,
    id,
  );
  for (const address of [email, ...members]) {
    await query(
      "insert into seat (id, team_id, user_id) select ?, ?, id from user where email = ?",
      crypto.randomUUID(),
      id,
      address,
    );
  }
  return id;
}

// Cloudflare tells the country of a visitor. This one has its own prices, so
// that the prices of a developer stay as they are.
export const COUNTRY = "AQ";

interface PromotionFields {
  percentOff: number;
  code: string;
  expiresAt?: number;
}

/** Opens the sign-in once, and adds the prices to its database. */
export async function createBuyer(page: Page) {
  const email = await createVisitor(page, { country: COUNTRY });
  await signUp(page, email);
  const { query } = await openAccount(email);
  for (const [license, amount] of [
    ["personal", 26700],
    ["team", 78900],
  ] as const) {
    await query(
      `insert or ignore into price
        (id, license, currency, country, amount, stripe_price_id, stripe_product_id)
        values (?1, ?2, 'usd', ?3, ?4, ?1, ?1)`,
      `test_${license}`,
      license,
      COUNTRY,
      amount,
    );
  }
  return email;
}

/** A new visitor who sees the prices, because a license needs one. */
export async function createPricedVisitor(page: Page) {
  await createBuyer(page);
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  return createVisitor(page, { country: COUNTRY });
}

export async function addPromotion(
  email: string,
  { percentOff, code, expiresAt }: PromotionFields,
) {
  const { query } = await openAccount(email);
  await query(
    `insert into promotion
      (id, code, percent_off, expires_at, stripe_promotion_code_id)
      values (?1, ?1, ?2, nullif(?3, ''), ?1)`,
    code,
    percentOff,
    expiresAt ?? "",
  );
}
