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
import { DatabaseSync } from "node:sqlite";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";

// The local servers write each email to a file instead of sending it.
const inbox = join(import.meta.dirname, "../../.cloudflare/tmp/email");
// They keep one database file for the preview site and one for production.
const databases = join(import.meta.dirname, "../../.cloudflare/state/v3/d1");
const password = "orchid lantern 7 gravel";

/** Waits for an email that starts with the given line, and returns its text. */
async function readEmail(firstLine: string) {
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
async function readCode(email: string) {
  const text = await readEmail(
    `Enter this code to confirm ${email} and save your password:`,
  );
  return text.match(/^\d{6}$/m)?.[0] ?? "";
}

/**
 * Gives a team license to an account, as a payment does, and seats to it and
 * the other accounts. Stripe takes the payment on its own page, so this writes
 * to the database of the local server.
 */
function addTeam(name: string, [email, ...members]: [string, ...string[]]) {
  for (const path of globSync(join(databases, "*/*.sqlite"))) {
    // This file has no tables of the site.
    if (path.endsWith("metadata.sqlite")) continue;
    using client = new DatabaseSync(path, { timeout: 5000 });
    const user = client
      .prepare("select id from user where email = ?")
      .get(email);
    if (!user) continue;
    const id = crypto.randomUUID();
    const userId = String(user.id);
    client
      .prepare(
        "insert into purchase (id, user_id, license, grant_reason) values (?, ?, 'team', 'A test')",
      )
      .run(id, userId);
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
    return;
  }
  throw new Error("The account is in no local database");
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

/** Creates an account with a confirmed address, and opens it. */
async function signUp(page: Page, email: string) {
  await page.goto("/sign-up/");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("textbox", { name: "Code" }).fill(await readCode(email));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("You do not have Ariakit Plus yet."),
  ).toBeVisible();
}

test("create an account, sign out, sign in, and delete it", async ({
  page,
}) => {
  const email = await createVisitor(page);
  // Anyone can do this with the address of another person. The password of the
  // person with the code must replace this one.
  await page.goto("/sign-up/");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page
    .getByRole("textbox", { name: "Password" })
    .fill("the password of a stranger");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("textbox", { name: "Code" })).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Plus" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  // The sign-in page has the same fields.
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  const code = await readCode(email);
  await page
    .getByRole("textbox", { name: "Code" })
    .fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/^This code is not correct/)).toBeVisible();
  // Some email apps copy the code with a space.
  await page
    .getByRole("textbox", { name: "Code" })
    .fill(`${code.slice(0, 3)} ${code.slice(3)}`);
  await page.getByRole("button", { name: "Continue" }).click();
  const signOut = page.getByRole("button", { name: "Sign out", exact: true });
  await expect(signOut).toBeVisible();
  // The connection drops after the sign-out.
  const sessionPath = "**/api/auth/get-session*";
  await page.route(sessionPath, (route) => route.abort());
  await signOut.click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.unroute(sessionPath);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // An account without a password, and a slow answer about it.
  const accountsPath = "**/api/auth/list-accounts*";
  const answer = Promise.withResolvers<void>();
  await page.route(accountsPath, async (route) => {
    await answer.promise;
    await route.fulfill({ json: [] });
  });
  await page.getByRole("button", { name: "Delete account…" }).click();
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(page.getByRole("dialog").locator(":focus")).toBeVisible();
  answer.resolve();
  const deleteAccount = page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete account" });
  await expect(deleteAccount).toBeVisible();
  await expect(page.getByRole("dialog").locator(":focus")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  // The form stays until the dialog is gone.
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.unroute(accountsPath);

  await page.getByRole("button", { name: "Delete account…" }).click();
  await expect(page.getByRole("textbox", { name: "Password" })).toBeFocused();
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await deleteAccount.click();
  await expect(page.getByText("Your account is deleted.")).toBeVisible();
  await page.goto("/sign-in/");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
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
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page
    .getByRole("textbox", { name: "Password" })
    .fill("a password that nobody remembers");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByText(/^We do not know if the email was sent/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send another email" }),
  ).toBeEnabled();
  await expect(page.getByRole("textbox", { name: "Code" })).toBeVisible();

  await page.goto("/sign-in/");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Send the code" }).click();
  await page.getByRole("textbox", { name: "Code" }).fill(await readCode(email));
  await page.getByRole("textbox", { name: "New password" }).fill(password);
  // The connection drops.
  const savePath = "**/api/auth/email-otp/reset-password";
  await page.route(savePath, (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(
    page.getByText(/^We do not know if your password is saved/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
});

test("a payment stays on the page when the session cannot be read again", async ({
  page,
}) => {
  const email = await createVisitor(page);
  // This stands in for Stripe. Each new payment form starts one checkout.
  const licenses: string[] = [];
  await page.route("**/api/plus/checkout", (route) => {
    licenses.push(route.request().postDataJSON().license);
    return route.fulfill({ status: 502, json: { error: "stripe" } });
  });
  const next = encodeURIComponent("/plus/checkout/?license=team");
  await page.goto(`/sign-up/?next=${next}`);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("textbox", { name: "Code" }).fill(await readCode(email));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("radio", { name: "Team" })).toBeChecked();
  await expect.poll(() => licenses).toEqual(["team"]);

  // The buyer comes back from the app of the bank while the connection drops.
  await page.route("**/api/auth/get-session*", (route) => route.abort());
  const failed = page.waitForEvent("requestfailed");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await failed;
  await page.getByText("Personal").click();
  await expect.poll(() => licenses).toEqual(["team", "personal"]);
});

/** Signs in without an account, for a page whose answers a test mocks. */
async function mockSession(page: Page) {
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

test("the checkout shows what a personal license takes off a team", async ({
  page,
}) => {
  await mockSession(page);
  // This stands in for Stripe, and the test does not load its form.
  await page.route("https://js.stripe.com/**", (route) => route.abort());
  await page.route("**/api/plus/checkout", (route) => {
    const team = route.request().postDataJSON().license === "team";
    const credit = team ? 26700 : 0;
    return route.fulfill({
      json: {
        clientSecret: "cs_test_secret",
        publishableKey: "pk_test_fake",
        offer: {
          license: team ? "team" : "personal",
          currency: "usd",
          amount: team ? 78900 : 26700,
          credit,
          total: team ? 41760 : 21360,
          promotion: { percentOff: 20 },
        },
      },
    });
  });
  // Each value of the summary follows its name.
  const summary = page.getByRole("definition");
  const upgrade = page.getByText(/^Your personal license counts toward/);

  await page.goto("/plus/checkout/?license=team");
  await expect(summary).toHaveText([
    "$789.00",
    "−$267.00",
    "−$104.40",
    "$417.60",
  ]);
  await expect(upgrade).toBeVisible();

  await page.getByText("Personal", { exact: true }).click();
  await expect(summary).toHaveText(["$267.00", "−$53.40", "$213.60"]);
  await expect(upgrade).toBeHidden();
});

/** Creates two accounts at the same time, because each one takes seconds. */
async function signUpTwo(page: Page, otherPage: Page) {
  const signUpNew = async (page: Page) => {
    const email = await createVisitor(page);
    await signUp(page, email);
    return email;
  };
  return Promise.all([signUpNew(page), signUpNew(otherPage)]);
}

test("a person joins a team with the invitation of its owner", async ({
  page,
  browser,
}) => {
  // Two accounts and many pages take long on CI.
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  addTeam("The first team", [ownerEmail]);
  await page.reload();
  await page
    .getByRole("link", { name: "Manage the team “The first team”" })
    .click();
  await expect(page.getByText("1 of 10 places are taken.")).toBeVisible();

  const emailField = page.getByRole("textbox", { name: "Email" });
  const send = page.getByRole("button", { name: "Send invitation" });
  await emailField.fill(ownerEmail);
  await send.click();
  await expect(page.getByText("This person already has a seat.")).toBeVisible();
  await emailField.fill(memberEmail);
  await send.click();
  await expect(
    page.getByText(`We sent the invitation to ${memberEmail}.`),
  ).toBeVisible();
  await expect(page.getByText("2 of 10 places are taken.")).toBeVisible();
  await expect(emailField).toHaveValue("");
  const invitation = await readEmail(`${ownerEmail} invites you`);
  expect(invitation).toContain(memberEmail);
  expect(invitation).toContain(new URL("/plus/", page.url()).href);
  const reference = invitation.match(/the reference ([0-9A-F]{6})\./)?.[1];

  const oldPage = await page.context().newPage();
  await oldPage.goto(page.url());
  await expect(oldPage.getByText("2 of 10 places are taken.")).toBeVisible();
  await memberPage.reload();
  await memberPage
    .getByRole("button", {
      name: `Accept the invitation to “The first team” (reference ${reference})`,
    })
    .click();
  // The button is gone, so the result has the focus.
  await expect(
    memberPage.getByText("You joined the team “The first team”."),
  ).toBeFocused();
  await expect(
    memberPage.getByText(/^You have Ariakit Plus through the team/),
  ).toBeVisible();
  // Only the owner sees the addresses of the team.
  await memberPage.goto(page.url());
  await expect(
    memberPage.getByText(/^You do not manage this team/),
  ).toBeVisible();

  // The pages of the owner still show the invitation.
  await oldPage
    .getByRole("button", { name: `Send again (${memberEmail})` })
    .click();
  await expect(
    oldPage.getByText("This person already has a seat."),
  ).toBeFocused();
  await expect(
    oldPage.getByRole("button", { name: `Remove… (${memberEmail})` }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: `Cancel invitation (${memberEmail})` })
    .click();
  await expect(
    page.getByText("This invitation is not open anymore."),
  ).toBeFocused();
  await expect(
    page.getByRole("button", { name: `Remove… (${memberEmail})` }),
  ).toBeVisible();
});

test("a person tells apart two teams with the same name", async ({ page }) => {
  await mockSession(page);
  let invitations = ["1A2B3C", "4D5E6F"].map((reference) => ({
    id: reference,
    reference,
    team: "design's team",
  }));
  await page.route("**/api/plus/account", (route) =>
    route.fulfill({
      json: { personal: false, teams: [], invitations, billing: false },
    }),
  );
  await page.route("**/api/plus/team", (route) => {
    const { invitationId } = route.request().postDataJSON();
    invitations = invitations.filter(({ id }) => id !== invitationId);
    return route.fulfill({ json: {} });
  });
  await page.goto("/plus/");
  const second = "“design's team” (reference 4D5E6F)";
  await expect(
    page.getByText(`You have an invitation to the team ${second}.`),
  ).toBeVisible();
  await page
    .getByRole("button", { name: `Decline the invitation to ${second}` })
    .click();
  await expect(
    page.getByText("You declined the invitation to the team “design's team”."),
  ).toBeVisible();
  // The email of this one still has its reference.
  await expect(
    page.getByText("“design's team” (reference 1A2B3C)."),
  ).toBeVisible();
  expect(invitations.map(({ id }) => id)).toEqual(["1A2B3C"]);
});

test("the owner of a team passes it to a member and leaves", async ({
  page,
  browser,
}) => {
  // Two accounts and many pages take long on CI.
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  addTeam("The first team", [ownerEmail, memberEmail]);
  await page.reload();
  await page.getByRole("link", { name: /^Manage the team/ }).click();
  const makeOwner = `Make owner… (${memberEmail})`;
  await expect(page.getByRole("button", { name: makeOwner })).toBeVisible();
  const oldPage = await page.context().newPage();
  await oldPage.goto(page.url());
  await expect(oldPage.getByRole("button", { name: makeOwner })).toBeVisible();
  const passTeam = async (page: Page) => {
    await page.getByRole("button", { name: makeOwner }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Make owner" }).click();
  };
  await passTeam(page);
  await expect(page.getByText("The team has a new owner.")).toBeVisible();
  await passTeam(oldPage);
  await expect(oldPage.getByText(/^You do not manage this team/)).toBeVisible();
  await expect(oldPage.getByText(memberEmail)).toBeHidden();

  await memberPage.reload();
  await expect(
    memberPage.getByRole("link", { name: /^Manage the team/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Leave the team/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
  await expect(
    page.getByText("You left the team “The first team”."),
  ).toBeFocused();
  await expect(
    page.getByText("You do not have Ariakit Plus yet."),
  ).toBeVisible();
});

test("the team page shows the result and the list of the last action", async ({
  page,
}) => {
  const user = await mockSession(page);
  // This stands in for the server, whose answers can get out of order.
  let emails = ["bob@example.com", "cid@example.com"];
  let error = "";
  let answer: Promise<void> | null = null;
  await page.route("**/api/plus/team*", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      const { action, invitationId } = request.postDataJSON();
      if (error) return route.fulfill({ status: 409, json: { error } });
      if (action === "cancel") {
        emails = emails.filter((email) => email !== invitationId);
      }
      return route.fulfill({ json: {} });
    }
    const json = {
      id: "team",
      name: "The first team",
      seats: [{ userId: user.id, email: user.email }],
      invitations: emails.map((email) => ({ id: email, email })),
    };
    const wait = answer;
    answer = null;
    await wait;
    await route.fulfill({ json }).catch(() => {});
  });
  await page.goto("/plus/team/?id=team");

  const result = page.getByText(/^We sent the invitation to bob/);
  const sendAgain = page.getByRole("button", { name: "Send again (bob" });
  await sendAgain.click();
  await expect(result).toBeVisible();
  error = "full";
  await sendAgain.click();
  await expect(page.getByText(/^All 10 places are taken/)).toBeVisible();
  await expect(result).toBeHidden();
  error = "";

  // The list after the first change arrives after the second one.
  const first = Promise.withResolvers<void>();
  answer = first.promise;
  await page.getByRole("button", { name: "Cancel invitation (bob" }).click();
  await expect.poll(() => answer === null).toBe(true);
  await page.getByRole("button", { name: "Cancel invitation (cid" }).click();
  await expect(page.getByText("1 of 10 places are taken.")).toBeVisible();
  first.resolve();
  await page.waitForTimeout(100);
  await expect(page.getByText("1 of 10 places are taken.")).toBeVisible();
});

test("a bot check without an answer does not block the form", async ({
  page,
}) => {
  await page.clock.install();
  // A firewall holds the script of the check.
  await page.route("https://challenges.cloudflare.com/**", () => {});
  // The load event can wait for the script.
  await page.goto("/sign-in/", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
  // The first try can end just before the form needs it. Then the form waits
  // for a second one.
  await expect(async () => {
    await page.clock.fastForward(10_000);
    await expect(
      page.getByText(/^We could not check that you are not a bot/),
    ).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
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
  await page.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  const started = page.waitForResponse(url);
  await page.getByRole("button", { name: "Sign in" }).click();
  await started;
  server.close();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
  await page.clock.fastForward(30_000);
  await expect(page.getByText(/^Something went wrong/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
});

test("the bot check asks for a click while a request needs it", async ({
  page,
}) => {
  await page.clock.install();
  const email = await createVisitor(page, { suspicious: true });
  await page.goto("/sign-up/");
  const human = page.getByText("I am human");
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/^Confirm that you are not a bot/)).toBeVisible();
  // The new account and its email need one check each.
  await human.click();
  await human.click();

  await page.getByRole("textbox", { name: "Code" }).fill(await readCode(email));
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  // Another email is possible after 30 seconds.
  await page.clock.runFor(30_000);
  await page.getByRole("button", { name: "Send another email" }).click();
  await expect(human).toBeVisible();
  // The email still waits, so the person cannot ask for a third one.
  await page.clock.runFor(30_000);
  await expect(
    page.getByRole("button", { name: "Send another email" }),
  ).toBeDisabled();
  // The code needs no check.
  await page.getByRole("button", { name: "Continue" }).click();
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
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("You did not finish the sign-in.")).toBeVisible();
});
