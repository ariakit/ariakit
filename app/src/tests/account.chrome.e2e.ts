/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { once } from "node:events";
import { globSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";

// The local servers write each email to a file instead of sending it.
const inbox = join(import.meta.dirname, "../../.cloudflare/tmp/email");
const password = "orchid lantern 7 gravel";

/**
 * Waits for the email to the given address and returns the code in it.
 */
async function readCode(email: string) {
  const firstLine = `Enter this code to confirm ${email} and save your password:`;
  let code = "";
  const findCode = () => {
    const text = globSync(join(inbox, "*/email-text/*.txt"))
      .map((path) => readFileSync(path, "utf8"))
      .find((text) => text.startsWith(firstLine));
    code = text?.match(/^\d{6}$/m)?.[0] ?? "";
    return code;
  };
  await expect.poll(findCode).not.toBe("");
  return code;
}

interface VisitorOptions {
  /** Cloudflare asks the visitor to click in each check. */
  suspicious?: boolean;
}

// Each test is a new visitor with a new address, so the tests can run at the
// same time, and a retry does not meet the limits or the account of the first
// try.
async function createVisitor(
  page: Page,
  { suspicious = false }: VisitorOptions = {},
) {
  const id = crypto.randomUUID();
  const [a, b] = crypto.getRandomValues(new Uint8Array(2));
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `198.18.${a}.${b}` });
  // The real check needs seconds on CI, and these tests need many of them.
  await page.route("https://challenges.cloudflare.com/**", (route) =>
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

test("create an account, sign out, sign in, and delete it", async ({
  page,
  q,
}) => {
  const email = await createVisitor(page);
  // Anyone can do this with the address of another person. The password of the
  // person with the code must replace this one.
  await page.goto("/sign-up/");
  await q.textbox("Email").fill(email);
  await q.textbox("Password").fill("the password of a stranger");
  await q.button("Create account").click();
  await expect(q.textbox("Code")).toBeVisible();

  await page.goto("/");
  await q.link("Plus").click();
  await q.link("Create an account").click();
  // The sign-in page has the same fields.
  await expect(q.heading("Create an account")).toBeVisible();
  await q.textbox("Email").fill(email);
  await q.textbox("Password").fill(password);
  await q.button("Create account").click();

  const code = await readCode(email);
  await q.textbox("Code").fill(code === "000000" ? "111111" : "000000");
  await q.button("Continue").click();
  await expect(q.text(/^This code is not correct/)).toBeVisible();
  // Some email apps copy the code with a space.
  await q.textbox("Code").fill(`${code.slice(0, 3)} ${code.slice(3)}`);
  await q.button("Continue").click();
  await expect(q.button("Sign out")).toBeVisible();
  // The connection drops after the sign-out.
  const sessionPath = "**/api/auth/get-session*";
  await page.route(sessionPath, (route) => route.abort());
  await q.button("Sign out").click();
  await expect(q.heading("Sign in")).toBeVisible();
  await page.unroute(sessionPath);
  await q.textbox("Email").fill(email);
  await q.textbox("Password").fill(password);
  await q.button("Sign in").click();

  // An account without a password, and a slow answer about it.
  const accountsPath = "**/api/auth/list-accounts*";
  const answer = Promise.withResolvers<void>();
  await page.route(accountsPath, async (route) => {
    await answer.promise;
    await route.fulfill({ json: [] });
  });
  await q.button("Delete account…").click();
  await expect(q.text("Loading…")).toBeVisible();
  await expect(q.dialog().locator(":focus")).toBeVisible();
  answer.resolve();
  await expect(q.button("Delete account")).toBeVisible();
  await expect(q.dialog().locator(":focus")).toBeVisible();
  await q.button("Cancel").click();
  // The form stays until the dialog is gone.
  await expect(q.dialog()).toBeHidden();
  await page.unroute(accountsPath);

  await q.button("Delete account…").click();
  await expect(q.textbox("Password")).toBeFocused();
  await q.textbox("Password").fill(password);
  await q.button("Delete account").click();
  await expect(q.text("Your account is deleted.")).toBeVisible();
  await page.goto("/sign-in/");
  await q.textbox("Email").fill(email);
  await q.textbox("Password").fill(password);
  await q.button("Sign in").click();
  await expect(
    q.text(/^The email address or the password is not correct/),
  ).toBeVisible();
});

test("a password reset repairs an account that nobody confirmed", async ({
  page,
  q,
}) => {
  const email = await createVisitor(page);
  // Each email arrives, but the answer to its request gets lost.
  const sendPath = "**/api/auth/email-otp/request-password-reset";
  await page.route(sendPath, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await page.goto("/sign-up/");
  await q.textbox("Email").fill(email);
  await q.textbox("Password").fill("a password that nobody remembers");
  await q.button("Create account").click();
  await expect(q.text(/^We do not know if the email was sent/)).toBeVisible();
  await expect(q.button("Send another email")).toBeEnabled();
  await expect(q.textbox("Code")).toBeVisible();

  await page.goto("/sign-in/");
  await q.link("Forgot password?").click();
  await expect(q.heading("Reset your password")).toBeVisible();
  await q.textbox("Email").fill(email);
  await q.button("Send the code").click();
  await q.textbox("Code").fill(await readCode(email));
  await q.textbox("New password").fill(password);
  // The connection drops.
  const savePath = "**/api/auth/email-otp/reset-password";
  await page.route(savePath, (route) => route.abort(), { times: 1 });
  await q.button("Change password").click();
  await expect(
    q.text(/^We do not know if your password is saved/),
  ).toBeVisible();
  await q.button("Change password").click();
  await expect(q.button("Sign out")).toBeVisible();
  await expect(q.text(email)).toBeVisible();
});

test("a bot check without an answer does not block the form", async ({
  page,
  q,
}) => {
  await page.clock.install();
  // A firewall holds the script of the check.
  await page.route("https://challenges.cloudflare.com/**", () => {});
  // The load event can wait for the script.
  await page.goto("/sign-in/", { waitUntil: "domcontentloaded" });
  await q.textbox("Email").fill("ada@example.com");
  await q.textbox("Password").fill(password);
  await q.button("Sign in").click();
  await expect(q.button("Sign in")).toBeDisabled();
  // The first try can end just before the form needs it. Then the form waits
  // for a second one.
  await expect(async () => {
    await page.clock.fastForward(10_000);
    await expect(
      q.text(/^We could not check that you are not a bot/),
    ).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await expect(q.button("Sign in")).toBeEnabled();
});

// This test uses the real bot check.
test("an answer that stops halfway does not block the form", async ({
  page,
  q,
}) => {
  const server = createServer((_request, response) => {
    response.write("{");
  });
  await once(server.listen(0), "listening");
  const address = server.address();
  const port = typeof address === "object" ? address?.port : address;
  const url = `http://localhost:${port}/`;
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.continue({ url }),
  );
  await page.clock.install();
  await page.goto("/sign-in/");
  await q.textbox("Email").fill("ada@example.com");
  await q.textbox("Password").fill(password);
  const started = page.waitForResponse(url);
  await q.button("Sign in").click();
  await started;
  server.close();
  await expect(q.button("Sign in")).toBeDisabled();
  await page.clock.fastForward(30_000);
  await expect(q.text(/^Something went wrong/)).toBeVisible();
  await expect(q.button("Sign in")).toBeEnabled();
});

test("the bot check asks for a click while a request needs it", async ({
  page,
  q,
}) => {
  await page.clock.install();
  const email = await createVisitor(page, { suspicious: true });
  await page.goto("/sign-up/");
  const human = q.text("I am human");
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  await q.textbox("Email").fill(email);
  await q.textbox("Password").fill(password);
  await q.button("Create account").click();
  await expect(q.text(/^Confirm that you are not a bot/)).toBeVisible();
  // The new account and its email need one check each.
  await human.click();
  await human.click();

  await q.textbox("Code").fill(await readCode(email));
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  // Another email is possible after 30 seconds.
  await page.clock.runFor(30_000);
  await q.button("Send another email").click();
  await expect(human).toBeVisible();
  // The email still waits, so the person cannot ask for a third one.
  await page.clock.runFor(30_000);
  await expect(q.button("Send another email")).toBeDisabled();
  // The code needs no check.
  await q.button("Continue").click();
  await expect(q.button("Sign out")).toBeVisible();
});

test("a cancel at GitHub leads back to the sign-in page", async ({
  page,
  q,
}) => {
  await createVisitor(page);
  // The answer of GitHub when the person cancels there.
  await page.route("https://github.com/login/oauth/authorize?*", (route) => {
    const { searchParams } = new URL(route.request().url());
    const answer = new URLSearchParams({
      error: "access_denied",
      state: searchParams.get("state") ?? "",
    });
    const location = `${searchParams.get("redirect_uri")}?${answer}`;
    return route.fulfill({ status: 302, headers: { location } });
  });
  await page.goto("/sign-up/");
  await q.button("Continue with GitHub").click();
  await expect(q.heading("Sign in")).toBeVisible();
  await expect(q.text("You did not finish the sign-in.")).toBeVisible();
});
