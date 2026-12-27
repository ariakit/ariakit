// What a person does in the browser. The texts of the pages are only here.
import { createHmac } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { getContext, rootPath } from "./context.ts";

// The local server writes each email and its database here.
const statePath = join(rootPath, "app/.cloudflare");

const password = "orchid lantern 7 gravel";

async function readEmailCode(email: string) {
  const start = `Enter this code to confirm ${email} `;
  let text: string | undefined;
  await expect
    .poll(() => {
      const paths = globSync(join(statePath, "tmp/email/*/email-text/*.txt"));
      text = paths
        .map((path) => readFileSync(path, "utf8"))
        .find((email) => email.startsWith(start));
      return text;
    })
    .toBeTruthy();
  return text?.match(/^\d{6}$/m)?.[0] ?? "";
}

/**
 * Gives the browser of a person an address of its own, for the limits of the
 * server, and a bot check that needs no network.
 */
async function preparePage(page: Page) {
  const [a, b] = crypto.getRandomValues(new Uint8Array(2));
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `198.18.${a}.${b}` });
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      // The server has the test key of the bot check, which takes this token.
      body: `window.turnstile = {
        render(element, options) {
          options.callback("XXXX.DUMMY.TOKEN.XXXX");
        },
        remove() {},
      };`,
    }),
  );
}

/**
 * Creates an account behind an address that asks for a sign-in, and returns its
 * email.
 */
export async function signUp(page: Page, url: string) {
  const email = `${crypto.randomUUID()}@example.com`;
  await preparePage(page);
  await page.goto(url);
  await page.getByRole("link", { name: "Create an account" }).click();
  // The page for the sign-in has the same fields.
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  const code = await readEmailCode(email);
  await page.getByRole("textbox", { name: "Code" }).fill(code);
  await page.getByRole("button", { name: "Continue" }).click();
  return email;
}

/** A code can be shown in two halves, such as `WDJB-MJHT`. */
export function getCodePattern(userCode: string) {
  const letters = userCode.replace(/\W/g, "").split("");
  return new RegExp(letters.join("[\\s-]?"));
}

/** Checks the page that a program linked to, and allows its code. */
export async function allowCode(
  page: Page,
  userCode: string,
  name = "Ariakit CLI",
) {
  await expect(page.getByText(getCodePattern(userCode)).first()).toBeVisible();
  await expect(page.getByText(`${name} on Linux`)).toBeVisible();
  await expect(
    page.getByText("Only allow this if you started it yourself just now"),
  ).toBeVisible();
  const allow = page.getByRole("button", { name: "Allow", exact: true });
  await allow.click();
  await expect(allow).toBeHidden();
}

/** Opens the account page and signs out one of these machines there. */
export async function signOutOneMachine(page: Page, count: number) {
  await page.goto(`${getContext().url}/plus/`);
  const machines = page
    .getByRole("listitem")
    .filter({ hasText: "Ariakit on Linux" });
  await expect(machines).toHaveCount(count);
  await machines.first().getByRole("button", { name: "Sign out" }).click();
  await expect(machines).toHaveCount(count - 1);
}

/** Only one of the local databases has the account of this test. */
function changeOneRow(change: (client: DatabaseSync) => number | bigint) {
  let changes = 0;
  // The preview site has a database of its own.
  for (const path of globSync(join(statePath, "state/v3/d1/*/*.sqlite"))) {
    // This file has no tables of the site.
    if (path.endsWith("metadata.sqlite")) continue;
    using client = new DatabaseSync(path, { timeout: 5000 });
    changes += Number(change(client));
  }
  expect(changes).toBe(1);
}

export function givePlus(email: string) {
  changeOneRow(
    (client) =>
      client
        .prepare(
          "insert into purchase (id, user_id, license, grant_reason) select ?, id, 'personal', 'A test' from user where email = ?",
        )
        .run(crypto.randomUUID(), email).changes,
  );
}

/** Moves a login into the past, as if these days had gone by. */
export function ageLogin(token: string, days: number) {
  const milliseconds = days * 24 * 60 * 60 * 1000;
  changeOneRow(
    (client) =>
      client
        .prepare(
          "update session set created_at = created_at - ?1, updated_at = updated_at - ?1, expires_at = expires_at - ?1 where token = ?2",
        )
        .run(milliseconds, token).changes,
  );
}

/** The value of a cookie as the server signs it. */
export function signCookie(token: string) {
  const { secret } = getContext();
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  return encodeURIComponent(`${token}.${signature}`);
}
