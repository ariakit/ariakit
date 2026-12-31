/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { CLI_GUIDE_PATH } from "#app/lib/paths.ts";
import { test } from "#app/test-utils/fixtures.ts";
import {
  addInvitation,
  addPaymentResult,
  addPurchase,
  addTeam,
  clickMenuItem,
  createVisitor,
  deleteAccount,
  getSignOut,
  openAccount,
  openMoreActions,
  openPersonMenu,
  password,
  readCode,
  readEmail,
  signIn,
  signUp,
  signUpTwo,
  waitForScripts,
} from "./account.e2e-helper.ts";

/** The cards of the examples ask this before they show the prompt. */
async function readAccess(page: Page) {
  const response = await page.request.get("/api/plus/access");
  return response.json();
}

function getEmail(page: Page) {
  return page.getByRole("textbox", { name: "Email" });
}

function getCode(page: Page) {
  return page.getByRole("textbox", { name: "Code" });
}

function getPassword(page: Page, name = "Password") {
  return page.getByRole("textbox", { name });
}

function getContinue(page: Page) {
  return page.getByRole("button", { name: "Continue", exact: true });
}

/** The state of a person in the table of a team, in the column for it. */
function getState(page: Page, state: string) {
  return page.getByRole("cell", { name: state, exact: true });
}

/** Comes back to the page after a minute, so it reads the account again. */
async function returnToPage(page: Page) {
  await page.evaluate(() => {
    const { now } = Date;
    Date.now = () => now() + 60_000;
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

/** The link in the top bar. The footer has one too. */
function getPlusLink(page: Page) {
  return page
    .getByRole("banner")
    .getByRole("link", { name: "Plus", exact: true });
}

test("create an account, add a password, sign in with it, and delete it", async ({
  page,
}) => {
  // Many forms and three emails take long on CI.
  test.slow();
  const email = await createVisitor(page);
  await page.goto("/");
  await getPlusLink(page).click();
  // A visitor sees what Ariakit Plus is, with the sign-in in place of the link.
  await expect(page).toHaveURL("/plus/");
  await expect(getPlusLink(page)).toBeHidden();
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/sign-in/");
  await getEmail(page).fill("ada");
  await getContinue(page).click();
  await expect(page.getByText(/^Enter an email address/)).toBeVisible();
  await getEmail(page).fill(email);
  await getContinue(page).click();
  // Nobody else may see the address of a person in the one of the page.
  await expect(page).toHaveURL("/sign-in/code/");
  await expect(page.getByText(email)).toBeVisible();
  const code = await readCode(email);
  await getCode(page).fill(code === "000000" ? "111111" : "000000");
  await expect(page.getByText(/^This code is not correct/)).toBeVisible();
  await page.reload();
  // Some email apps copy the code with spaces. A paste has the limits of the
  // field, which `fill` does not have.
  await waitForScripts(page);
  await getCode(page).focus();
  await page.keyboard.insertText(code.split("").join(" "));
  await expect(page).toHaveURL("/plus/");

  const addPassword = page.getByRole("button", { name: "Add a password" });
  await addPassword.click();
  const passwordCode = await readCode(email, "password");
  await getCode(page).fill(passwordCode === "000000" ? "111111" : "000000");
  const save = page.getByRole("button", { name: "Save the password" });
  await getPassword(page, "New password").fill(password);
  await save.click();
  // A field with an error has the focus, so a screen reader reads both.
  await expect(page.getByText(/^This code is not correct/)).toBeVisible();
  await expect(getCode(page)).toBeFocused();
  await expect(getCode(page)).toHaveValue("");
  await page.keyboard.type(passwordCode);
  await getPassword(page, "New password").fill("short");
  await save.click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await expect(getPassword(page, "New password")).toBeFocused();
  await getPassword(page, "New password").fill(password);
  await save.click();
  await expect(page.getByText("Your new password works")).toBeVisible();
  await expect(page.getByText("password sign-in")).toBeVisible();

  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  await getEmail(page).fill(email);
  await getContinue(page).click();
  await page.getByRole("link", { name: "Use your password instead" }).click();
  await expect(page).toHaveURL("/sign-in/password/");
  await getPassword(page).fill("not the password");
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await submit.click();
  await expect(
    page.getByText("The email address or the password is not correct."),
  ).toBeVisible();
  await getPassword(page).fill(password);
  await submit.click();
  await expect(getSignOut(page)).toBeVisible();

  // This browser knows now how the person signs in.
  await getSignOut(page).click();
  await getEmail(page).fill(email);
  await getContinue(page).click();
  await expect(page).toHaveURL("/sign-in/password/");
  await getPassword(page).fill(password);
  await submit.click();

  await deleteAccount(page);
  const dialog = page.getByRole("dialog");
  await expect(getPassword(page)).toBeFocused();
  await getPassword(page).fill("not the password");
  const confirm = dialog.getByRole("button", { name: "Delete account" });
  await confirm.click();
  await expect(dialog.getByText("The password is not correct.")).toBeVisible();
  await getPassword(page).fill(password);
  await confirm.click();
  const deleted = page.getByRole("heading", {
    name: "Your account is deleted",
  });
  await expect(deleted).toBeVisible();
  await page.goBack();
  await expect(getEmail(page)).toBeVisible();
  await expect(deleted).toBeHidden();
  await page.reload();
  await expect(page).toHaveURL("/sign-in/");
});

test("a person who mistypes the code types it again", async ({ page }) => {
  const email = await createVisitor(page);
  await page.goto("/sign-in/");
  await getEmail(page).fill(email);
  await getContinue(page).click();
  await expect(getCode(page)).toBeFocused();
  const code = await readCode(email);
  await page.keyboard.type(code === "000000" ? "111111" : "000000");
  await expect(page.getByText(/^This code is not correct/)).toBeVisible();
  await expect(getCode(page)).toBeFocused();
  await expect(getCode(page)).toHaveValue("");
  await page.keyboard.type(code);
  await expect(getSignOut(page)).toBeVisible();
});

test("an account without a password goes after a sign-out on all devices", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await page.goto("/sign-in/");
  await signIn(page, email);
  await openMoreActions(page);
  await clickMenuItem(page, "Sign out on all devices");
  await expect(page).toHaveURL("/sign-in/");
  await signIn(page, email);
  await deleteAccount(page);
  const dialog = page.getByRole("dialog");
  await expect(getPassword(page)).toBeHidden();
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(
    page.getByRole("heading", { name: "Your account is deleted" }),
  ).toBeVisible();
});

test("a page deletes only the account that it shows", async ({ page }) => {
  test.slow();
  const email = await createVisitor(page);
  await signUp(page, email);
  await deleteAccount(page);
  // Another person signs in, and the old page stays open.
  const otherPage = await page.context().newPage();
  const otherEmail = await createVisitor(otherPage);
  await otherPage.goto("/plus/");
  await getSignOut(otherPage).click();
  await expect(otherPage).toHaveURL("/sign-in/");
  await signIn(otherPage, otherEmail);
  await expect(getSignOut(otherPage)).toBeVisible();

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Account" }).getByText(otherEmail),
  ).toBeVisible();
  // This throws for an account that is gone.
  for (const address of [email, otherEmail]) {
    await openAccount(address);
  }
});

test("a saved password shows without an answer about the account", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await signUp(page, email);
  await page.getByRole("button", { name: "Add a password" }).click();
  await getCode(page).fill(await readCode(email, "password"));
  await getPassword(page, "New password").fill(password);
  // The page read the account when the person came back from the email, and
  // that answer comes only after the save.
  const read = Promise.withResolvers<void>();
  const saved = Promise.withResolvers<void>();
  const held = page.waitForRequest("**/api/plus/account");
  await page.route("**/api/plus/account", (route) => route.abort());
  await page.route(
    "**/api/plus/account",
    async (route) => {
      const response = await route.fetch();
      read.resolve();
      await saved.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await returnToPage(page);
  await read.promise;
  await page.getByRole("button", { name: "Save the password" }).click();
  await expect(page.getByText("Your new password works")).toBeVisible();
  saved.resolve();
  await (await held).response();
  // No state tells that the page got the late answer and kept the password.
  await page.waitForTimeout(500);
  await expect(page.getByText("password sign-in")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Change your password" }),
  ).toBeVisible();
  await deleteAccount(page);
  await expect(getPassword(page)).toBeFocused();
});

test("a sign-in returns to the page that asked for it", async ({ page }) => {
  const email = await createVisitor(page);
  await page.goto(`/sign-in/?next=${CLI_GUIDE_PATH}%23mcp-server`);
  await signIn(page, email);
  await expect(page).toHaveURL(`${CLI_GUIDE_PATH}#mcp-server`);
  // The page of the site has its own scripts.
  await page
    .getByRole("main")
    .getByRole("link", { name: "Plus", exact: true })
    .click();
  await expect(getSignOut(page)).toBeVisible();
  // A link between the account and the site opens a new document.
  await page.evaluate(() => Object.assign(window, { kept: true }));
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Pricing", exact: true })
    .click();
  await expect(page).toHaveURL("/pricing/");
  expect(await page.evaluate(() => "kept" in window)).toBe(false);
  await page.goto("/sign-in/?next=https://example.com/");
  await expect(page).toHaveURL("/plus/");
});

test("a person who takes too long starts the sign-in again", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await page.goto("/sign-in/");
  await getEmail(page).fill(email);
  await getContinue(page).click();
  await expect(getCode(page)).toBeVisible();
  const code = await readCode(email);
  // The browser forgets the address after as long as the code works.
  await page.context().clearCookies({ name: "sign-in" });
  await getCode(page).fill(code);
  await expect(page).toHaveURL("/sign-in/");
  const problem = page.getByText(/^This took too long/);
  await expect(problem).toBeVisible();
  await page.reload();
  await expect(getEmail(page)).toBeVisible();
  await expect(problem).toBeHidden();
});

test("a person joins a team with the invitation of its owner", async ({
  page,
  browser,
}) => {
  // Two accounts and many pages take long on CI.
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  const teamId = await addTeam("The first team", [ownerEmail]);
  await page.reload();
  await expect(page.getByText("1 of 10 seats")).toBeVisible();

  const field = page.getByRole("textbox", { name: /person to invite$/ });
  const invite = page.getByRole("button", { name: "Invite", exact: true });
  await field.fill(ownerEmail);
  await invite.click();
  await expect(page.getByText("This person already has a seat.")).toBeVisible();
  await field.fill(memberEmail);
  await invite.click();
  await expect(page.getByText("2 of 10 seats")).toBeVisible();
  await expect(field).toHaveValue("");
  const invitation = await readEmail(`${ownerEmail} invites you`);
  expect(invitation).toContain(memberEmail);
  expect(invitation).toContain(new URL("/sign-in/", page.url()).href);
  const reference = invitation.match(/the reference ([0-9A-F]{6})\./)?.[1];

  const oldPage = await page.context().newPage();
  await oldPage.goto(page.url());
  await expect(getState(oldPage, "Invited")).toBeVisible();
  await memberPage.reload();
  const question = memberPage.getByRole("region", {
    name: "Join The first team?",
  });
  await expect(question).toContainText(
    `${ownerEmail} invited you. Invitation ${reference}`,
  );
  // The person can also buy a license, and gets to the settings.
  await expect(
    memberPage.getByRole("link", { name: "Get Personal" }),
  ).toBeVisible();
  await expect(getSignOut(memberPage)).toBeVisible();
  await question.getByRole("button", { name: /^Accept/ }).click();
  // The button is gone, so the result has the focus.
  await expect(
    memberPage.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();
  expect(await readAccess(memberPage)).toEqual({ access: "plus" });
  await memberPage.reload();
  await expect(
    memberPage.getByRole("button", { name: "Leave the team…" }),
  ).toBeVisible();
  // Only the owner sees the addresses of the team.
  await memberPage.goto(`/plus/?id=${teamId}`);
  await expect(getSignOut(memberPage)).toBeVisible();
  await expect(memberPage.getByText(ownerEmail)).toBeHidden();

  // The page of the owner still shows the invitation.
  await oldPage
    .getByRole("button", { name: `Actions for ${memberEmail}` })
    .click();
  await clickMenuItem(oldPage, "Send again");
  await expect(
    oldPage.getByText("This person already has a seat."),
  ).toBeVisible();
  await expect(getState(oldPage, "Invited")).toBeHidden();
  await page
    .getByRole("button", { name: `Actions for ${memberEmail}` })
    .click();
  await clickMenuItem(page, "Cancel the invitation");
  await expect(
    page.getByText("This invitation is not open anymore."),
  ).toBeVisible();
  await expect(page.getByText("2 of 10 seats")).toBeVisible();
});

test("the question about a team closes when the page shows another one", async ({
  page,
}) => {
  // Three sign-ins take long on CI.
  test.slow();
  const email = await createVisitor(page);
  await signUp(page, email);
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  const owner = await createVisitor(page);
  await signUp(page, owner);
  const ids = [
    await addTeam("Design", [owner, email]),
    await addTeam("Compiler", [owner, email]),
  ];
  await getSignOut(page).click();
  await signIn(page, email);
  await expect(getSignOut(page)).toBeVisible();
  await page.goto(`/plus/?id=${ids[0]}`);
  await page.getByRole("link", { name: /^Compiler/ }).click();
  await expect(page).toHaveURL(`/plus/?id=${ids[1]}`);
  await page.getByRole("button", { name: "Leave the team…" }).click();
  await expect(
    page.getByRole("dialog", { name: "Leave Compiler?" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`/plus/?id=${ids[0]}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Design", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the code for a new password is in view at the end of the window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  const email = await createVisitor(page);
  await signUp(page, email);
  const button = page.getByRole("button", { name: "Add a password" });
  await waitForScripts(page);
  await button.evaluate((element) => {
    const { bottom } = element.getBoundingClientRect();
    window.scrollBy({ top: bottom - 590, behavior: "instant" });
  });
  await button.click();
  await expect(getCode(page)).toBeFocused();
  await expect(getCode(page)).toBeInViewport({ ratio: 1 });
});

test("a person tells apart two teams with the same name", async ({
  page,
  browser,
}) => {
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  await addTeam("My own", [memberEmail]);
  const references: string[] = [];
  for (const _ of [1, 2]) {
    const id = await addTeam("Design", [ownerEmail]);
    const data = { action: "invite", teamId: id, email: memberEmail };
    const headers = { origin: new URL(page.url()).origin };
    await page.request.post("/api/plus/team", { data, headers });
  }
  await memberPage.reload();
  const decline = memberPage.getByRole("button", { name: /^Decline/ });
  await expect(decline).toHaveCount(2);
  // An action of the team gives the focus to its box, below the invitations.
  await memberPage
    .getByRole("button", { name: "Actions for your seat" })
    .click();
  await clickMenuItem(memberPage, "Free your seat");
  await expect(
    memberPage.getByRole("region", { name: "People" }),
  ).toBeFocused();
  for (const button of await decline.all()) {
    const name = (await button.textContent()) ?? "";
    references.push(name.slice(-6));
  }
  await decline.nth(1).click();
  await expect(decline).toHaveCount(1);
  // The button is gone, so the next box has the focus.
  await expect(
    memberPage.getByRole("region", { name: "Join Design?" }),
  ).toBeFocused();
  // The email of this one still has its reference.
  await expect(
    memberPage.getByText(`invited you. Invitation ${references[0]}`),
  ).toBeVisible();
  await memberPage.getByRole("button", { name: /^Accept/ }).click();
  await expect(decline).toHaveCount(0);
  await expect(
    memberPage.getByRole("heading", { level: 1, name: "Design" }),
  ).toBeVisible();
  await expect(
    memberPage.getByRole("region", { name: "Connect your agent" }),
  ).toBeFocused();
  await expect(
    memberPage
      .getByRole("navigation", { name: "Your licenses" })
      .getByRole("link", { name: /^Design/ }),
  ).toHaveAttribute("aria-current", "page");
});

test("an invitation shows in the account that is open", async ({
  page,
  browser,
}) => {
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  // The clock of this computer is behind.
  await memberPage.addInitScript(() => {
    const { now } = Date;
    Date.now = () => now() - 5 * 60_000;
  });
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  const teamId = await addTeam("Design", [ownerEmail]);
  const invite = async () => {
    const data = { action: "invite", teamId, email: memberEmail };
    const headers = { origin: new URL(page.url()).origin };
    await page.request.post("/api/plus/team", { data, headers });
  };
  await invite();
  // The person is in the middle of something when the page reads the account.
  await memberPage.getByRole("button", { name: "Add a password" }).click();
  const newPassword = getPassword(memberPage, "New password");
  await newPassword.fill(password);
  await returnToPage(memberPage);
  const invitation = memberPage.getByRole("region", { name: "Join Design?" });
  await expect(invitation).toBeVisible();
  await expect(newPassword).toHaveValue(password);
  await expect(newPassword).toBeFocused();
  // Without the invitation, the licenses come first.
  await invitation.getByRole("button", { name: /^Decline/ }).click();
  await expect(
    memberPage.getByRole("region", { name: "License" }),
  ).toBeFocused();
  await invite();

  // A person who wants to buy a license sees the invitation first.
  await memberPage.goto("/plus/checkout/?code=LATER");
  await expect(memberPage).toHaveURL("/plus/?code=LATER");
  await expect(invitation).toBeVisible();
  await invitation.getByRole("button", { name: /^Accept/ }).click();
  await expect(
    memberPage.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();
  // The seat did not use the code.
  await memberPage.getByRole("link", { name: "Go to your account" }).click();
  await expect(memberPage).toHaveURL(`/plus/?id=${teamId}&code=LATER`);

  // A seat is not a team of the person, who can still buy a license.
  await addPurchase(memberEmail, "personal");
  await addPaymentResult(memberPage, {
    buyer: memberEmail,
    membershipId: "personal",
  });
  await memberPage.goto("/plus/");
  await expect(
    memberPage.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();
});

test("a late answer about the account does not replace a newer one", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await signUp(page, email);
  await addInvitation(email, "Design");
  await page.reload();
  const accept = page.getByRole("button", { name: /^Accept/ });
  await accept.click({ trial: true });
  const joined = Promise.withResolvers<void>();
  const read = Promise.withResolvers<void>();
  await page.route(
    "**/api/plus/account",
    async (route) => {
      const response = await route.fetch();
      read.resolve();
      await joined.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const held = page.waitForRequest("**/api/plus/account");
  await returnToPage(page);
  await read.promise;
  await accept.click();
  const seat = page.getByText("You have a seat in Design.");
  await expect(seat).toBeVisible();
  joined.resolve();
  await (await held).response();
  // No state tells that the page got the late answer and did nothing.
  await page.waitForTimeout(500);
  await expect(seat).toBeVisible();
});

test("a late answer about one person does not show to the next one", async ({
  page,
}) => {
  test.slow();
  const email = await createVisitor(page);
  await signUp(page, email);
  await addPurchase(email, "personal");
  await addInvitation(email, "Design");
  await page.reload();
  const accept = page.getByRole("button", { name: /^Accept/ });
  await expect(accept).toBeVisible();
  // The owner cancels the invitation, so the page has a message about it too.
  const { query } = await openAccount(email);
  await query("delete from invitation where email = ?", email);
  const read = Promise.withResolvers<void>();
  const changed = Promise.withResolvers<void>();
  const held = page.waitForRequest("**/api/plus/account");
  await page.route(
    "**/api/plus/account",
    async (route) => {
      const response = await route.fetch();
      const answer = await response.json();
      read.resolve();
      await changed.promise;
      // The server can wait for Stripe before it reads the account.
      answer.account.readAt = Date.now() + 1000;
      await route.fulfill({ response, json: answer });
    },
    { times: 1 },
  );
  await accept.click();
  await read.promise;

  const otherPage = await page.context().newPage();
  const otherEmail = await createVisitor(otherPage);
  await otherPage.goto("/plus/");
  await getSignOut(otherPage).click();
  await expect(otherPage).toHaveURL("/sign-in/");
  await signIn(otherPage, otherEmail);
  await expect(getSignOut(otherPage)).toBeVisible();
  // The page sees that another person is there now.
  await returnToPage(page);
  const settings = page.getByRole("region", { name: "Account" });
  await expect(settings).toContainText(otherEmail);
  const licenses = page.getByRole("link", { name: "Get Personal" });
  await expect(licenses).toBeVisible();
  changed.resolve();
  // The page gives up on an answer that takes too long, and then this test
  // would prove nothing.
  expect(await (await held).response()).not.toBeNull();
  // No state tells that the page got the late answer and did nothing.
  await page.waitForTimeout(500);
  await expect(licenses).toBeVisible();
  await expect(
    page.getByText("This invitation does not work anymore"),
  ).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Connect your agent" }),
  ).toBeHidden();
});

test("a late page does not bring back a canceled invitation", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await signUp(page, email);
  await addPurchase(email, "personal");
  const teamId = await addTeam("Design", [email]);
  await page.reload();
  await page
    .getByRole("textbox", { name: /person to invite$/ })
    .fill("grace@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  const actions = page.getByRole("button", {
    name: "Actions for grace@example.com",
  });
  await expect(actions).toBeVisible();
  const read = Promise.withResolvers<void>();
  const canceled = Promise.withResolvers<void>();
  await page.route(`**/plus/?id=${teamId}`, async (route) => {
    const response = await route.fetch();
    read.resolve();
    await canceled.promise;
    await route.fulfill({ response });
  });
  await page
    .getByRole("navigation", { name: "Your licenses" })
    .getByRole("link", { name: /^Design/ })
    .click();
  await read.promise;
  await actions.click();
  await clickMenuItem(page, "Cancel the invitation");
  await expect(actions).toBeHidden();
  canceled.resolve();
  await expect(page).toHaveURL(`/plus/?id=${teamId}`);
  // No state tells that the page showed the late answer.
  await page.waitForTimeout(500);
  await expect(actions).toBeHidden();
});

test("an owner sees that the email for the last seat did not go out", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await signUp(page, email);
  const teamId = await addTeam("The first team", [email]);
  const { query } = await openAccount(email);
  for (const index of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await query(
      "insert into invitation (id, team_id, email, expires_at) values (?, ?, ?, ?)",
      crypto.randomUUID(),
      teamId,
      `${index}@example.com`,
      Date.now() + 60 * 60 * 1000,
    );
  }
  await page.reload();
  await expect(page.getByText("9 of 10 seats")).toBeVisible();
  await page.route(
    "**/api/plus/team",
    async (route) => {
      await route.fetch();
      await route.fulfill({ status: 502, json: { error: "send" } });
    },
    { times: 1 },
  );
  await page
    .getByRole("textbox", { name: /person to invite$/ })
    .fill("grace@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText("10 of 10 seats")).toBeVisible();
  const error = page.getByText(/^The invitation is saved, but/);
  await expect(error).toBeVisible();
  await page
    .getByRole("button", { name: "Actions for grace@example.com" })
    .click();
  await clickMenuItem(page, "Send again");
  await expect(error).toBeHidden();
});

test("an invitation that ends does not surprise either person", async ({
  page,
  browser,
  baseURL,
}) => {
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  const teamId = await addTeam("Design", [ownerEmail]);
  const send = async (data: object) => {
    const headers = { origin: new URL(page.url()).origin };
    const url = "/api/plus/team";
    const response = await page.request.post(url, { data, headers });
    expect(response.status()).toBe(200);
  };
  await send({ action: "invite", teamId, email: memberEmail });
  await page.reload();
  const invited = getState(page, "Invited");
  await expect(invited).toBeVisible();

  // A payment that needs an answer shows first, and the invitation with it.
  const value = JSON.stringify({ problem: "unconfirmed" });
  const flash = { name: "plus-flash", value: encodeURIComponent(value) };
  await context.addCookies([{ ...flash, url: baseURL }]);
  await memberPage.reload();
  const accept = memberPage.getByRole("button", { name: /^Accept/ });
  await expect(
    memberPage.getByText("We are confirming your payment"),
  ).toBeVisible();
  await expect(accept).toBeVisible();

  const { query } = await openAccount(ownerEmail);
  const [row] = await query(
    "select id from invitation where team_id = ?",
    teamId,
  );
  const invitationId = row?.id;
  await send({ action: "cancel", teamId, invitationId });
  await accept.click();
  await expect(
    memberPage.getByRole("region", {
      name: "This invitation does not work anymore",
    }),
  ).toBeFocused();

  // The page of the owner reads the team again while the owner types.
  const field = page.getByRole("textbox", { name: /person to invite$/ });
  await field.fill("ada");
  await returnToPage(page);
  await expect(invited).toBeHidden();
  await expect(field).toBeFocused();
});

test("the owner of a team renames it, passes it on, and leaves", async ({
  page,
  browser,
}) => {
  // Two accounts and many pages take long on CI.
  test.slow();
  await using context = await browser.newContext();
  const memberPage = await context.newPage();
  const [ownerEmail, memberEmail] = await signUpTwo(page, memberPage);
  await addTeam("The first team", [ownerEmail, memberEmail]);
  expect(await readAccess(page)).toEqual({ access: "plus" });
  await page.reload();
  await page.getByRole("button", { name: "Rename the team" }).click();
  const name = page.getByRole("textbox", { name: "Name of the team" });
  await expect(name).toBeFocused();
  await name.fill("Compiler crew");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Compiler crew" }),
  ).toBeVisible();

  // Each button is gone after its action, so the box has the focus.
  const team = page.getByRole("region", { name: "People" });
  await page.getByRole("button", { name: "Actions for your seat" }).click();
  await clickMenuItem(page, "Free your seat");
  await expect(getState(page, "Owner, without a seat")).toBeVisible();
  await page.getByRole("button", { name: "Take a seat" }).click();
  await expect(getState(page, "Owner, without a seat")).toBeHidden();
  await expect(team).toBeFocused();
  const addPassword = page.getByRole("button", { name: "Add a password" });
  await addPassword.click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(addPassword).toBeFocused();

  // The account of the owner of an active team cannot go.
  await deleteAccount(page);
  await expect(
    page.getByRole("dialog", { name: "You own Compiler crew" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  const oldPage = await page.context().newPage();
  await oldPage.goto(page.url());
  const passTeam = async (page: Page) => {
    await page
      .getByRole("button", { name: `Actions for ${memberEmail}` })
      .click();
    await clickMenuItem(page, "Make owner…");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Make owner" }).click();
  };
  await passTeam(page);
  const leave = page.getByRole("button", { name: "Leave the team…" });
  await expect(leave).toBeVisible();
  await expect(page.getByText(memberEmail)).toBeHidden();
  await passTeam(oldPage);
  await expect(
    oldPage.getByRole("button", { name: "Leave the team…" }),
  ).toBeVisible();
  await expect(oldPage.getByText(memberEmail)).toBeHidden();

  await memberPage.reload();
  await expect(
    memberPage.getByRole("button", { name: `Actions for ${ownerEmail}` }),
  ).toBeVisible();
  await leave.click();
  await page.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
  await expect(leave).toBeHidden();
  await expect(getSignOut(page)).toBeVisible();
  expect(await readAccess(page)).toEqual({ access: "none" });
});

test("a page of a person who signed out in another tab asks for a sign-in", async ({
  page,
}) => {
  const email = await createVisitor(page);
  await page.goto("/sign-in/");
  await signIn(page, email);
  await expect(getSignOut(page)).toBeVisible();
  await addTeam("The first team", [email]);
  await page.reload();
  const otherTab = await page.context().newPage();
  await otherTab.goto("/plus/");
  await getSignOut(otherTab).click();
  await expect(otherTab).toHaveURL("/sign-in/");
  await page
    .getByRole("textbox", { name: /person to invite$/ })
    .fill("grace@example.com");
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page).toHaveURL("/sign-in/");
});

test("a bot check without an answer does not block the form", async ({
  page,
}) => {
  await page.clock.install();
  // A firewall holds the script of the check.
  await page.route("https://challenges.cloudflare.com/**", () => {});
  // The load event can wait for the script.
  await page.goto("/sign-in/", { waitUntil: "domcontentloaded" });
  await expect(async () => {
    await getEmail(page).fill("ada@example.com");
    await getContinue(page).click();
    await expect(getContinue(page)).toBeDisabled({ timeout: 500 });
  }).toPass();
  // The first try can end just before the form needs it. Then the form waits
  // for a second one.
  await expect(async () => {
    await page.clock.fastForward(10_000);
    await expect(
      page.getByText(/^We could not check that you are not a bot/),
    ).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await expect(getContinue(page)).toBeEnabled();
});

test("an answer that does not come does not block the form", async ({
  page,
}) => {
  await createVisitor(page);
  await page.goto("/sign-in/");
  await page.clock.install();
  const sent = Promise.withResolvers<void>();
  await page.route("**/sign-in/", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent.resolve();
    return undefined;
  });
  await getEmail(page).fill("ada@example.com");
  await getContinue(page).click();
  await sent.promise;
  await expect(getContinue(page)).toBeDisabled();
  await page.clock.fastForward(30_000);
  await expect(page.getByText(/^Something went wrong/)).toBeVisible();
  await expect(getContinue(page)).toBeEnabled();
});

test("the bot check asks for a click while a request needs it", async ({
  page,
}) => {
  const email = await createVisitor(page, { suspicious: true });
  await page.goto("/sign-in/");
  const human = page.getByText("I am human");
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  await getEmail(page).fill(email);
  await getContinue(page).click();
  await expect(page.getByText(/^Confirm that you are not a bot/)).toBeVisible();
  await human.click();
  await expect(getCode(page)).toBeVisible();
  // The step before has a check of its own until it is gone.
  await expect(page.locator("[data-leaving]")).toHaveCount(0);
  await expect(human).toBeAttached();
  await expect(human).toBeHidden();
  // Another email is possible after 30 seconds.
  const sendAgain = page.getByRole("button", { name: /^Send again/ });
  await expect(sendAgain).toBeDisabled();
  // The code needs no check.
  await getCode(page).fill(await readCode(email));
  await expect(getSignOut(page)).toBeVisible();
});

test("a cancel at GitHub leads back to the step of the person", async ({
  page,
}) => {
  await createVisitor(page);
  // Playwright cannot answer in place of GitHub after a redirect, so this sends
  // the browser to where GitHub returns when the person cancels there.
  await page.route("**/plus/checkout/team/sign-in/", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const { origin: site } = new URL(route.request().url());
    const response = await route.fetch({
      // Playwright does not tell the origin of such a form.
      headers: { ...route.request().headers(), origin: site },
      maxRedirects: 0,
    });
    const { searchParams, origin } = new URL(response.headers().location ?? "");
    expect(origin).toBe("https://github.com");
    const answer = new URLSearchParams({
      error: "access_denied",
      state: searchParams.get("state") ?? "",
    });
    const location = `${searchParams.get("redirect_uri")}?${answer}`;
    const headers = { ...response.headers(), location };
    return route.fulfill({ response, headers });
  });
  await page.goto("/plus/checkout/team/sign-in/");
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByText("You did not finish the sign-in.")).toBeVisible();
  await expect(page).toHaveURL(/\/plus\/checkout\/team\/sign-in\/\?error=/);
});

test("the page has its place before its scripts run", async ({
  page,
  browser,
}) => {
  await createVisitor(page);
  const options = { viewport: { width: 1280, height: 800 } };
  await using context = await browser.newContext({
    ...options,
    javaScriptEnabled: false,
  });
  const plainPage = await context.newPage();
  await page.setViewportSize(options.viewport);
  // GitHub returns to this address after a cancel, so the box has an error too.
  for (const path of [
    "/sign-in/?error=access_denied",
    "/plus/checkout/team/sign-in/",
  ]) {
    const boxes = [];
    for (const current of [plainPage, page]) {
      await current.goto(path);
      if (current === page) await waitForScripts(page);
      const field = current.locator("input[name=email]");
      await expect(field).toBeVisible();
      // Without scripts, a line above the page says that it needs them.
      const top = await current.locator("[data-plus-page]").boundingBox();
      const box = await field.boundingBox();
      boxes.push({ ...box, y: (box?.y ?? 0) - (top?.y ?? 0) });
    }
    expect(boxes[0]).toEqual(boxes[1]);
  }
});

test("a button of the account waits for the scripts of the page", async ({
  page,
  browser,
}) => {
  const email = await createVisitor(page);
  await signUp(page, email);
  await addPurchase(email, "personal");
  await using context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const plainPage = await context.newPage();
  await plainPage.goto("/plus/");
  // An inert button does nothing, also for a screen reader.
  await expect(
    plainPage.locator("[inert] button", { hasText: "Sign out" }),
  ).toBeVisible();
  const inertCorner = "header button[inert]";
  await expect(
    plainPage.locator(inertCorner, { hasText: email }),
  ).toBeVisible();

  // The corner of the top bar has a script of its own, and signs out with the
  // one of the page.
  const loaded = Promise.withResolvers<void>();
  await page.route("**/plus-page.react*", async (route) => {
    await loaded.promise;
    await route.fallback();
  });
  await page.goto("/plus/");
  await expect(
    page.getByRole("banner").locator("astro-island[ssr]"),
  ).toHaveCount(0);
  await expect(page.locator(inertCorner, { hasText: email })).toBeVisible();
  loaded.resolve();
  await openPersonMenu(page);
  await clickMenuItem(page, "Sign out");
  await expect(page).toHaveURL("/sign-in/");
});

test("the focus stays in the sign-in on a phone", async ({ browser }) => {
  await using context = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const email = await createVisitor(page);
  await page.goto("/sign-in/");
  await waitForScripts(page);
  // The keyboard would cover the other ways to sign in.
  await expect(getEmail(page)).not.toBeFocused();
  await getEmail(page).fill(email);
  await getContinue(page).click();
  await expect(getCode(page)).toBeFocused();
  await page.getByRole("link", { name: "Use another address" }).click();
  await expect(getEmail(page)).toHaveValue(email);
  await expect(page.getByRole("region", { name: "Account" })).toBeFocused();
});
