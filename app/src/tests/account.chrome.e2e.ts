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
}) => {
  const email = await createVisitor(page);
  // Anyone can do this with the address of another person. The password of the
  // person with the code must replace this one.
  await page.goto("/sign-up/");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("the password of a stranger");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Code", exact: true }),
  ).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Plus", exact: true }).click();
  await page
    .getByRole("link", { name: "Create an account", exact: true })
    .click();
  // The sign-in page has the same fields.
  await expect(
    page.getByRole("heading", { name: "Create an account", exact: true }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();

  const code = await readCode(email);
  await page
    .getByRole("textbox", { name: "Code", exact: true })
    .fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText(/^This code is not correct/)).toBeVisible();
  // Some email apps copy the code with a space.
  await page
    .getByRole("textbox", { name: "Code", exact: true })
    .fill(`${code.slice(0, 3)} ${code.slice(3)}`);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
  // The connection drops after the sign-out.
  const sessionPath = "**/api/auth/get-session*";
  await page.route(sessionPath, (route) => route.abort());
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.unroute(sessionPath);
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  // An account without a password, and a slow answer about it.
  const accountsPath = "**/api/auth/list-accounts*";
  const answer = Promise.withResolvers<void>();
  await page.route(accountsPath, async (route) => {
    await answer.promise;
    await route.fulfill({ json: [] });
  });
  await page
    .getByRole("button", { name: "Delete account…", exact: true })
    .click();
  await expect(page.getByText("Loading…", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").locator(":focus")).toBeVisible();
  answer.resolve();
  await expect(
    page.getByRole("button", { name: "Delete account", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog").locator(":focus")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  // The form stays until the dialog is gone.
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.unroute(accountsPath);

  await page
    .getByRole("button", { name: "Delete account…", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Password", exact: true }),
  ).toBeFocused();
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page
    .getByRole("button", { name: "Delete account", exact: true })
    .click();
  await expect(
    page.getByText("Your account is deleted.", { exact: true }),
  ).toBeVisible();
  await page.goto("/sign-in/");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText(/^The email address or the password is not correct/),
  ).toBeVisible();
});

test("a password reset repairs an account that nobody confirmed", async ({
  page,
}) => {
  const email = await createVisitor(page);
  // Each email arrives, but the answer to its request gets lost.
  const sendPath = "**/api/auth/email-otp/request-password-reset";
  await page.route(sendPath, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await page.goto("/sign-up/");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("a password that nobody remembers");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText(/^We do not know if the email was sent/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send another email", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("textbox", { name: "Code", exact: true }),
  ).toBeVisible();

  await page.goto("/sign-in/");
  await page
    .getByRole("link", { name: "Forgot password?", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Reset your password", exact: true }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("button", { name: "Send the code", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Code", exact: true })
    .fill(await readCode(email));
  await page
    .getByRole("textbox", { name: "New password", exact: true })
    .fill(password);
  // The connection drops.
  const savePath = "**/api/auth/email-otp/reset-password";
  await page.route(savePath, (route) => route.abort(), { times: 1 });
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(
    page.getByText(/^We do not know if your password is saved/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});

test("a bot check without an answer does not block the form", async ({
  page,
}) => {
  await page.clock.install();
  // A firewall holds the script of the check.
  await page.route("https://challenges.cloudflare.com/**", () => {});
  // The load event can wait for the script.
  await page.goto("/sign-in/", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("textbox", { name: "Email", exact: true })
    .fill("ada@example.com");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeDisabled();
  // The first try can end just before the form needs it. Then the form waits
  // for a second one.
  await expect(async () => {
    await page.clock.fastForward(10_000);
    await expect(
      page.getByText(/^We could not check that you are not a bot/),
    ).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeEnabled();
});

// This test uses the real bot check.
test("an answer that stops halfway does not block the form", async ({
  page,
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
  await page
    .getByRole("textbox", { name: "Email", exact: true })
    .fill("ada@example.com");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  const started = page.waitForResponse(url);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await started;
  server.close();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeDisabled();
  await page.clock.fastForward(30_000);
  await expect(page.getByText(/^Something went wrong/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeEnabled();
});

test("the bot check asks for a click while a request needs it", async ({
  page,
}) => {
  await page.clock.install();
  const email = await createVisitor(page, { suspicious: true });
  await page.goto("/sign-up/");
  const human = page.getByText("I am human", { exact: true });
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText(/^Confirm that you are not a bot/)).toBeVisible();
  // The new account and its email need one check each.
  await human.click();
  await human.click();

  await page
    .getByRole("textbox", { name: "Code", exact: true })
    .fill(await readCode(email));
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  // Another email is possible after 30 seconds.
  await page.clock.runFor(30_000);
  await page
    .getByRole("button", { name: "Send another email", exact: true })
    .click();
  await expect(human).toBeVisible();
  // The email still waits, so the person cannot ask for a third one.
  await page.clock.runFor(30_000);
  await expect(
    page.getByRole("button", { name: "Send another email", exact: true }),
  ).toBeDisabled();
  // The code needs no check.
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
});

test("a cancel at GitHub leads back to the sign-in page", async ({ page }) => {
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
  await page
    .getByRole("button", { name: "Continue with GitHub", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("You did not finish the sign-in.", { exact: true }),
  ).toBeVisible();
});
