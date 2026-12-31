/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { DatabaseSync } from "node:sqlite";
import type { DeviceCodeAnswer, DeviceTokenError } from "ariakit/protocol";
import { CLIENT_HEADER, CLIENT_ID } from "ariakit/protocol";
import { hashPassword } from "better-auth/crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { EmailMessage } from "./auth.ts";
import { createAuth, handleAuthRequest } from "./auth.ts";
import { BOT_CHECK_HEADER } from "./bot-check.ts";
import { answerCli } from "./cli-api.ts";
import { createDatabase } from "./database.test-helper.ts";
import { passTeam } from "./teams.ts";
import { createBucketStore } from "./versions.ts";

const origin = "https://next.ariakit.com";
const email = "ada@example.com";
const password = "a long password for ada";
const leakedPassword = "a password from a leak";
// The SHA-1 hash of that password, without the first five characters.
const leakedHashEnd = "A892A57A50C925481EB469649A95C8AC03C";
const botToken = "a token of a person";
const secret = "a secret that only this test uses";

// Answers for the services that the server asks. At GitHub, the code of a
// sign-in is the address of the person.
function stubServices({ leaks = new Response(`${leakedHashEnd}:42`) } = {}) {
  vi.stubGlobal("fetch", async (url: string | URL, init: FetchInit) => {
    const { href } = new URL(url);
    if (href.endsWith("/turnstile/v0/siteverify")) {
      const { response } = JSON.parse(String(init.body));
      return Response.json({ success: response === botToken });
    }
    if (href === "https://github.com/login/oauth/access_token") {
      const code = new URLSearchParams(String(init.body)).get("code");
      return Response.json({ access_token: code, refresh_token: "refresh" });
    }
    const [, address = ""] =
      new Headers(init?.headers).get("authorization")?.split(" ") ?? [];
    if (href === "https://api.github.com/user") {
      if (address === "offline") throw new Error("No connection to GitHub");
      return Response.json({
        id: address.length,
        login: "ada",
        name: "Ada Lovelace",
        avatar_url: "https://avatars.githubusercontent.com/u/1",
        email: null,
      });
    }
    if (href === "https://api.github.com/user/emails") {
      const verified = !address.startsWith("unconfirmed:");
      const email = address.replace("unconfirmed:", "");
      return Response.json([{ email, verified, primary: true }]);
    }
    // The service of leaked passwords gets the start of a hash, and answers
    // with the rest of each hash that it knows.
    return leaks.clone();
  });
}

interface FetchInit {
  body?: string | URLSearchParams;
  headers?: HeadersInit;
}

beforeEach(() => stubServices());

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// An action that runs once, next to the first query that starts with the text.
interface Overlap {
  time: "before" | "after";
  query: string;
  action: () => Promise<unknown>;
}

function createClient() {
  const client = new DatabaseSync(":memory:");
  let overlap: Overlap | null = null;
  const runOverlap = async (time: Overlap["time"], sql: string) => {
    if (overlap?.time !== time) return;
    if (!sql.startsWith(overlap.query)) return;
    const { action } = overlap;
    overlap = null;
    await action();
  };
  const database = createDatabase(client, runOverlap);

  const emails: EmailMessage[] = [];
  const pending: Promise<unknown>[] = [];
  let visitors = 0;

  const request = async (
    path: string,
    body?: Record<string, unknown>,
    headers?: Record<string, string>,
  ) => {
    // Each request gets its own instance, as on the site.
    const auth = createAuth({
      baseURL: origin,
      secret,
      turnstileSecretKey: "a secret key that only this test uses",
      github: { clientId: "github", clientSecret: "not a secret" },
      google: { clientId: "google", clientSecret: "not a secret" },
      database,
      sendEmail: async (message) => void emails.push(message),
      waitUntil: (promise) => void pending.push(promise),
    });
    const response = await handleAuthRequest(
      auth,
      new Request(`${origin}/api/auth${path}`, {
        method: body ? "POST" : "GET",
        body: body && JSON.stringify(body),
        headers: {
          origin,
          "content-type": "application/json",
          // A new visitor each time, so only the test of the limits meets them.
          "cf-connecting-ip": `192.0.2.${++visitors}`,
          [BOT_CHECK_HEADER]: botToken,
          ...headers,
        },
      }),
    );
    await Promise.all(pending.splice(0));
    return response;
  };

  const runBefore = (query: string, action: Overlap["action"]) => {
    overlap = { time: "before", query, action };
  };

  const runAfter = (query: string, action: Overlap["action"]) => {
    overlap = { time: "after", query, action };
  };

  const getCode = () => emails.at(-1)?.text.match(/^\d{6}$/m)?.[0] ?? "";

  /** Asks for the code of a sign-in, which also creates an account. */
  const askForSignIn = (address = email) =>
    request("/email-otp/send-verification-otp", {
      email: address,
      type: "sign-in",
    });

  const signInWithCode = (otp = getCode(), address = email) =>
    request("/sign-in/email-otp", { email: address, otp });

  /** Asks for the code of a new password. */
  const askForCode = (address = email) =>
    request("/email-otp/request-password-reset", { email: address });

  const savePassword = (password: string, otp = getCode(), address = email) =>
    request("/email-otp/reset-password", { email: address, otp, password });

  const signIn = (password: string, address = email) =>
    request("/sign-in/email", { email: address, password });

  /** Creates an account and gives it a password, which also signs in. */
  const signUp = async (password: string) => {
    await askForSignIn();
    await signInWithCode();
    await askForCode();
    return savePassword(password);
  };

  /**
   * Adds an account that nobody confirmed. Before the emailed codes, anyone
   * could make one with the address and a password of their choice.
   */
  const addUnconfirmed = async (password: string) => {
    const hash = await hashPassword(password);
    client.exec(`
      INSERT INTO user (id, name, email) VALUES ('stranger', '', '${email}');
      INSERT INTO account
        (id, account_id, provider_id, user_id, password, updated_at)
        VALUES ('old', 'stranger', 'credential', 'stranger', '${hash}', 0);
    `);
  };

  const getCookie = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");

  // Goes to GitHub and comes back. The code stands for the answer of GitHub.
  const signInWithGitHub = async (
    code = email,
    errorCallbackURL = "/sign-in/",
  ) => {
    const start = await request("/sign-in/social", {
      provider: "github",
      callbackURL: "/plus/",
      errorCallbackURL,
    });
    const { url } = await start.json();
    const state = new URL(url).searchParams.get("state") ?? "";
    const query = new URLSearchParams({ code, state });
    const cookie = getCookie(start);
    return request(`/callback/github?${query}`, undefined, { cookie });
  };

  const getUser = async (response: Response) => {
    const cookie = getCookie(response);
    const session = await request("/get-session", undefined, { cookie });
    return (await session.json())?.user;
  };

  return {
    database,
    emails,
    execute: (sql: string) => client.exec(sql),
    query: (sql: string) => client.prepare(sql).all(),
    request,
    runBefore,
    runAfter,
    getCode,
    askForSignIn,
    signInWithCode,
    signUp,
    addUnconfirmed,
    askForCode,
    savePassword,
    signIn,
    signInWithGitHub,
    getCookie,
    getUser,
  };
}

test("the first sign-in with a code creates the account", async () => {
  const client = createClient();
  await client.askForSignIn();
  const otp = client.getCode();
  const wrong = await client.signInWithCode(
    otp === "000000" ? "111111" : "000000",
  );
  expect(wrong.status).toBe(400);
  expect(wrong.headers.getSetCookie()).toEqual([]);
  expect(client.query("SELECT * FROM user")).toEqual([]);
  expect(client.emails).toEqual([
    {
      to: email,
      // Cloudflare keeps the subject, so it has no code.
      subject: "Your Ariakit code",
      text: expect.stringContaining(otp),
      html: expect.stringContaining(otp),
    },
  ]);

  const first = await client.getUser(await client.signInWithCode(otp));
  expect(first).toMatchObject({ email, emailVerified: true });
  // The code works once.
  expect((await client.signInWithCode(otp)).status).toBe(400);
  expect((await client.signIn(password)).status).toBe(401);

  await client.askForSignIn();
  expect(await client.getUser(await client.signInWithCode())).toEqual(first);
  // The code of a sign-in saves no password.
  await client.askForSignIn();
  expect((await client.savePassword(password)).status).toBe(400);
  await client.askForCode();
  const saved = await client.savePassword(password);
  expect(await client.getUser(saved)).toMatchObject({ email });
  const signedIn = await client.signIn(password);
  expect(await client.getUser(signedIn)).toMatchObject({ email });
});

test("a code removes the password that a stranger chose", async () => {
  const client = createClient();
  const strangerPassword = "a password that a stranger knows";
  await client.addUnconfirmed(strangerPassword);
  expect((await client.signIn(strangerPassword)).status).toBe(401);

  await client.askForSignIn();
  const session = await client.signInWithCode();
  expect(await client.getUser(session)).toMatchObject({
    email,
    emailVerified: true,
  });
  expect((await client.signIn(strangerPassword)).status).toBe(401);
  expect(client.query("SELECT * FROM account")).toEqual([]);

  // These would create an account with a password that needs no code, or accept
  // a code that keeps the password of the stranger.
  const body = { email, password, name: "", otp: "000000" };
  for (const path of [
    "/sign-up/email",
    "/email-otp/verify-email",
    "/email-otp/check-verification-otp",
  ]) {
    expect((await client.request(path, body)).status).toBe(404);
  }
  const emails = client.emails.length;
  for (const type of ["email-verification", "forget-password"]) {
    const path = "/email-otp/send-verification-otp";
    expect((await client.request(path, { email, type })).status).toBe(404);
  }
  expect(client.emails).toHaveLength(emails);
});

test("no answer tells whether an address has an account", async () => {
  const client = createClient();
  const stranger = "stranger@example.com";
  const visitorPassword = "a password that the visitor chose";
  await client.addUnconfirmed(visitorPassword);
  const getAnswer = async (response: Response) => ({
    status: response.status,
    headers: [...response.headers],
    text: await response.text(),
  });
  const expectSame = async (
    getResponse: (address: string) => Promise<Response>,
  ) => {
    const known = await getAnswer(await getResponse(email));
    expect(await getAnswer(await getResponse(stranger))).toEqual(known);
  };

  // A visitor can try the password of an account that nobody confirmed.
  await expectSame((address) => client.signIn(visitorPassword, address));
  await expectSame((address) => client.askForSignIn(address));
  expect(client.emails.map(({ to }) => to)).toEqual([email, stranger]);
  await expectSame((address) => client.askForCode(address));
  expect(client.emails.map(({ to }) => to)).toEqual([email, stranger, email]);

  // The library stops counting after three tries.
  const codes = client.emails.map(({ text }) => text.match(/^\d{6}$/m)?.[0]);
  const wrong =
    ["000000", "111111", "222222", "333333"].find(
      (code) => !codes.includes(code),
    ) ?? "";
  for (let i = 0; i < 4; i++) {
    await expectSame((address) =>
      client.savePassword(password, wrong, address),
    );
    await expectSame((address) => client.signInWithCode(wrong, address));
  }
});

test("reset the password with the code of either email", async () => {
  const client = createClient();
  await client.signUp(password);
  const oldSession = await client.signIn(password);
  expect(await client.getUser(oldSession)).toMatchObject({ email });

  await client.askForCode();
  const otp = client.getCode();
  await client.askForCode();
  expect(client.getCode()).toBe(otp);

  expect((await client.savePassword(leakedPassword)).status).toBe(400);
  expect(await client.getUser(oldSession)).toMatchObject({ email });
  // The refused password did not use up the code.
  const newPassword = "another long password for ada";
  expect((await client.savePassword(newPassword)).status).toBe(200);

  expect(await client.getUser(oldSession)).toBeUndefined();
  expect((await client.signIn(password)).status).toBe(401);
  expect((await client.signIn(newPassword)).status).toBe(200);
});

test("a reset ends only the sign-ins with the old password", async () => {
  const client = createClient();
  const newPassword = "another long password for ada";
  await client.signUp(password);

  // The whole reset happens after the sign-in checked the old password.
  await client.askForCode();
  client.runBefore('insert into "session"', () =>
    client.savePassword(newPassword),
  );
  const late = await client.signIn(password);
  expect(late.status).toBe(401);
  expect(await client.getUser(late)).toBeUndefined();

  // A whole reset happens after another one saved its password.
  await client.askForCode();
  let newest = new Response();
  client.runBefore('insert into "session"', async () => {
    await client.askForCode();
    newest = await client.savePassword(newPassword);
  });
  const replaced = await client.savePassword(password);
  expect(replaced.status).toBe(401);
  expect(await client.getUser(replaced)).toBeUndefined();
  expect(await client.getUser(newest)).toMatchObject({ email });

  // The whole sign-in happens before the reset saves the new password.
  await client.askForCode();
  let early = new Response();
  client.runBefore('update "account"', async () => {
    early = await client.signIn(newPassword);
  });
  expect((await client.savePassword(password)).status).toBe(200);
  expect(early.status).toBe(200);
  expect(early.headers.getSetCookie()).not.toEqual([]);
  expect(await client.getUser(early)).toBeUndefined();

  // Another device signs in after the reset saved the new password.
  await client.askForCode();
  let other = new Response();
  client.runAfter('update "account"', async () => {
    other = await client.signIn(newPassword);
  });
  expect((await client.savePassword(newPassword)).status).toBe(200);
  expect(await client.getUser(other)).toMatchObject({ email });
});

test("the old password stays when the sessions cannot end", async () => {
  const client = createClient();
  const newPassword = "another long password for ada";
  await client.signUp(password);

  await client.askForCode();
  client.runBefore('update "account"', async () => {
    await client.signIn(password);
    client.execute(`
      CREATE TRIGGER fail BEFORE DELETE ON session
      BEGIN SELECT RAISE(ABORT, 'no deletion'); END;
    `);
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await client.savePassword(newPassword)).status).toBe(500);
  client.execute("DROP TRIGGER fail");
  expect((await client.signIn(newPassword)).status).toBe(401);
  expect((await client.signIn(password)).status).toBe(200);

  // The failed reset can use up its code, but a new one works.
  await client.askForCode();
  expect((await client.savePassword(newPassword)).status).toBe(200);
  expect((await client.signIn(newPassword)).status).toBe(200);
});

test("change or delete an account only with a code or the password", async () => {
  const client = createClient();
  await client.signUp(password);
  const session = await client.signIn(password);
  const send = (path: string, body: Record<string, string>) =>
    client.request(path, body, { cookie: client.getCookie(session) });

  // The first route would keep the sessions on other devices. The second one
  // would remove the password from an account that GitHub also opens.
  for (const path of ["/change-password", "/unlink-account"]) {
    expect((await send(path, {})).status).toBe(404);
  }
  // These would send or take the token of each session, also of a program.
  expect((await send("/revoke-session", { token: "" })).status).toBe(404);
  const cookie = client.getCookie(session);
  const list = await client.request("/list-sessions", undefined, { cookie });
  expect(list.status).toBe(404);

  const { id: userId } = await client.getUser(session);
  const deleteUser = (body: Record<string, string>) =>
    send("/delete-user", { userId, ...body });
  expect((await deleteUser({})).status).toBe(400);
  // The server cannot check whether there is a password.
  vi.spyOn(console, "error").mockImplementation(() => {});
  client.runBefore('select "id", "expires_at"', () =>
    Promise.reject(new Error("No connection to the database")),
  );
  expect((await deleteUser({})).status).toBe(400);
  const wrong = { password: "not the password" };
  expect((await deleteUser(wrong)).status).toBe(400);
  expect(await client.getUser(session)).toMatchObject({ email });
  expect((await deleteUser({ password })).status).toBe(200);
  expect(await client.getUser(session)).toBeUndefined();
});

test("GitHub opens the account with the same confirmed address", async () => {
  const client = createClient();
  const first = await client.signInWithGitHub();
  expect(first.headers.get("location")).toBe("/plus/");
  const user = await client.getUser(first);
  // The app does not keep the name and the picture.
  const data = { email, emailVerified: true, name: "", image: null };
  expect(user).toMatchObject(data);

  // The person adds a password later.
  await client.askForCode();
  expect((await client.savePassword(password)).status).toBe(200);
  expect(await client.getUser(first)).toBeUndefined();
  expect(await client.getUser(await client.signIn(password))).toEqual(user);
  expect(await client.getUser(await client.signInWithGitHub())).toEqual(user);
  // Nor the tokens of GitHub.
  expect(
    client.query(
      "SELECT * FROM account WHERE coalesce(access_token, refresh_token) NOT NULL",
    ),
  ).toEqual([]);
});

test("a new password or a deleted account ends the codes of waiting programs", async () => {
  const client = createClient();
  const user = await client.getUser(await client.signInWithGitHub());
  // One code for this person, one for another person, and one that nobody
  // opened yet.
  const addCodes = () => {
    client.execute("DELETE FROM device_code");
    for (const id of [user.id, "bob", null]) {
      const userId = id && `'${id}'`;
      client.execute(
        `INSERT INTO device_code (id, device_code, user_code, user_id, expires_at, status)
        VALUES ('${id}', 'device ${id}', 'user ${id}', ${userId}, 0, 'approved')`,
      );
    }
  };
  const getOwners = () =>
    client.query("SELECT user_id FROM device_code").map((row) => row.user_id);
  const others = ["bob", null];

  // The first password adds a row, and the next one changes it.
  const passwords = [
    ['insert into "account"', password],
    ['update "account"', "another long password for ada"],
  ] as const;
  for (const [query, newPassword] of passwords) {
    addCodes();
    await client.askForCode();
    expect(getOwners()).toEqual([user.id, ...others]);
    // A program uses its code after the sessions ended, and before the new
    // password is saved.
    client.runBefore(query, async () =>
      client.execute(
        `INSERT INTO session (id, token, user_id, expires_at, updated_at, program)
        VALUES ('late', 'late', '${user.id}', 9e15, 0, 'cli')`,
      ),
    );
    expect((await client.savePassword(newPassword)).status).toBe(200);
    expect(getOwners()).toEqual(others);
    const programs = "SELECT id FROM session WHERE program NOT NULL";
    expect(client.query(programs)).toEqual([]);
  }

  // Another way to sign in is no new password.
  addCodes();
  client.execute("DELETE FROM account WHERE provider_id = 'github'");
  const session = await client.signInWithGitHub();
  expect(await client.getUser(session)).toEqual(user);
  expect(getOwners()).toEqual([user.id, ...others]);

  const cookie = client.getCookie(session);
  const body = {
    userId: user.id,
    password: "another long password for ada",
  };
  const deleted = await client.request("/delete-user", body, { cookie });
  expect(deleted.status).toBe(200);
  expect(getOwners()).toEqual(others);
});

test("two first sign-ins with GitHub link the account once", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const client = createClient();
  await client.signUp(password);

  const others: Response[] = [];
  client.runBefore('insert into "account"', async () => {
    others.push(await client.signInWithGitHub());
  });
  const refused = await client.signInWithGitHub();
  const location = refused.headers.get("location");
  expect(location).toBe("/sign-in/?error=unable_to_link_account");
  // With two links, the library refuses each later sign-in.
  others.push(await client.signInWithGitHub());
  expect(others).toHaveLength(2);
  for (const other of others) {
    expect(await client.getUser(other)).toMatchObject({ email });
  }
});

test("GitHub opens nothing with an address that nobody confirmed", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const client = createClient();
  // A stranger adds the address of Ada at GitHub, and tries before she has an
  // account and after it. The answer must be the same, whatever the stranger
  // adds to the address of the page.
  const tryAsStranger = async () => {
    const response = await client.signInWithGitHub(
      `unconfirmed:${email}`,
      "/sign-in/?a=1&error_description=b#c",
    );
    const location = response.headers.get("location");
    expect(location).toBe("/sign-in/?a=1&error=account_not_linked#c");
    expect(await client.getUser(response)).toBeUndefined();
  };
  await tryAsStranger();
  expect(client.query("SELECT * FROM user")).toEqual([]);

  // A stranger signed up here with the address of Ada, who then uses GitHub.
  await client.addUnconfirmed(password);
  const refused = await client.signInWithGitHub();
  const location = refused.headers.get("location");
  expect(location).toBe("/sign-in/?error=account_not_linked");
  expect(await client.getUser(refused)).toBeUndefined();

  await client.askForCode();
  await client.savePassword("another long password for ada");
  await tryAsStranger();
  const user = await client.getUser(await client.signInWithGitHub());
  expect(user).toMatchObject({ email });

  // This way to sign in gives different answers, and no page uses it.
  const body = { provider: "google", idToken: { token: "a token of Google" } };
  expect((await client.request("/sign-in/social", body)).status).toBe(404);
});

test("ask GitHub and Google only for the email address", async () => {
  const client = createClient();
  const scopes = { github: "user:email", google: "openid email" };
  for (const [provider, scope] of Object.entries(scopes)) {
    const body = { provider, callbackURL: "/plus/" };
    const response = await client.request("/sign-in/social", body);
    const { url } = await response.json();
    expect(new URL(url).searchParams.get("scope")).toBe(scope);
  }
});

test("delete an account without a password soon after the sign-in", async () => {
  const client = createClient();
  const session = await client.signInWithGitHub();
  const cookie = client.getCookie(session);
  const { id: userId } = await client.getUser(session);
  const deleteUser = () =>
    client.request("/delete-user", { userId }, { cookie });

  client.execute("UPDATE session SET created_at = created_at - 86400000");
  expect((await deleteUser()).status).toBe(400);
  client.execute("UPDATE session SET created_at = created_at + 86400000");
  expect((await deleteUser()).status).toBe(200);
  expect(await client.getUser(session)).toBeUndefined();
});

test("a page of another account deletes nothing", async () => {
  const client = createClient();
  // Another person signed in on this browser since the page opened.
  await client.signUp(password);
  const session = await client.signIn(password);
  const cookie = client.getCookie(session);
  client.execute(
    "INSERT INTO user (id, name, email) VALUES ('bob', '', 'bob@example.com')",
  );
  const bodies = [{ userId: "bob", password }, { userId: "bob" }, { password }];
  for (const body of bodies) {
    const refused = await client.request("/delete-user", body, { cookie });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "ACCOUNT_CHANGED" });
  }
  // Nobody knows which account this would delete.
  vi.spyOn(console, "error").mockImplementation(() => {});
  client.runBefore('select "id", "expires_at"', () =>
    Promise.reject(new Error("No connection to the database")),
  );
  const body = { userId: "bob", password };
  const unknown = await client.request("/delete-user", body, { cookie });
  expect(unknown.status).toBe(401);
  expect(client.query("SELECT email FROM user ORDER BY email")).toEqual([
    { email },
    { email: "bob@example.com" },
  ]);
});

test("only the owner of an active team must pass it on before deleting the account", async () => {
  const client = createClient();
  const session = await client.signInWithGitHub();
  const cookie = client.getCookie(session);
  const { id: userId } = await client.getUser(session);
  const deleteUser = () =>
    client.request("/delete-user", { userId }, { cookie });
  client.execute(`
    INSERT INTO purchase (id, user_id, grant_reason, license)
      SELECT 'order', id, 'A gift', 'team' FROM user WHERE email = '${email}';
    INSERT INTO team (id, name, owner_id, purchase_id)
      SELECT 'team', 'A team', id, 'order' FROM user WHERE email = '${email}';
  `);

  const refused = await deleteUser();
  expect(refused.status).toBe(400);
  expect(await refused.json()).toMatchObject({ code: "TEAM_OWNER" });
  // The refusal comes before the library deletes the ways to sign in.
  expect(await client.getUser(await client.signInWithGitHub())).toMatchObject({
    email,
  });

  // An ended team gives Plus to nobody, so it loses its owner instead.
  client.execute("UPDATE purchase SET status = 'refunded'");
  expect((await deleteUser()).status).toBe(200);
  expect(await client.getUser(session)).toBeUndefined();
  expect(client.query("SELECT owner_id FROM team")).toEqual([
    { owner_id: null },
  ]);
});

// Bob owns a team, and Ada has a seat in it and deletes her account.
async function createTeamMember() {
  const client = createClient();
  const session = await client.signInWithGitHub();
  const { id } = await client.getUser(session);
  const cookie = client.getCookie(session);
  client.execute(`
    INSERT INTO user (id, name, email) VALUES ('bob', '', 'bob@example.com');
    INSERT INTO purchase (id, user_id, grant_reason, license)
      VALUES ('order', 'bob', 'A gift', 'team');
    INSERT INTO team (id, name, owner_id, purchase_id)
      VALUES ('team', 'A team', 'bob', 'order');
    INSERT INTO seat (id, team_id, user_id) VALUES ('seat', 'team', '${id}');
  `);
  return {
    client,
    id,
    getOwner: () => client.query("SELECT owner_id FROM team"),
    deleteUser: () =>
      client.request("/delete-user", { userId: id }, { cookie }),
    passTeam: () =>
      passTeam(client.database, {
        teamId: "team",
        ownerId: "bob",
        newOwnerId: id,
      }),
  };
}

test("a person who gets a team during the deletion of the account keeps both", async () => {
  const { client, id, ...member } = await createTeamMember();
  let passed = false;
  client.runBefore('delete from "user"', async () => {
    passed = await member.passTeam();
  });
  const refused = await member.deleteUser();
  expect(passed).toBe(true);
  expect(refused.status).toBe(400);
  expect(await refused.json()).toMatchObject({ code: "TEAM_OWNER" });
  expect(member.getOwner()).toEqual([{ owner_id: id }]);
  expect(await client.getUser(await client.signInWithGitHub())).toMatchObject({
    id,
  });
});

test("a team stays with its owner when the next owner deletes the account", async () => {
  const { client, ...member } = await createTeamMember();
  let passed = true;
  client.runAfter('delete from "user"', async () => {
    passed = await member.passTeam();
  });
  expect((await member.deleteUser()).status).toBe(200);
  expect(passed).toBe(false);
  expect(member.getOwner()).toEqual([{ owner_id: "bob" }]);
  // The database deleted everything of the account with it.
  for (const table of ["session", "account", "seat"]) {
    expect(client.query(`SELECT * FROM ${table}`)).toEqual([]);
  }
});

test("log each failure without personal data", async () => {
  const client = createClient();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  // The second query breaks the rule that each address has one account.
  await client.askForSignIn();
  client.runBefore('insert into "user"', () => client.signInWithGitHub());
  expect((await client.signInWithCode()).status).toBe(500);
  // The service of leaked passwords is down.
  stubServices({ leaks: new Response(null, { status: 503 }) });
  await client.askForCode();
  expect((await client.savePassword(password)).status).toBe(500);
  // After GitHub, the person must see a page.
  const response = await client.signInWithGitHub("offline");
  const location = response.headers.get("location");
  expect(location).toBe("/sign-in/?error=internal_server_error");
  expect(log.mock.calls).toEqual([
    ["The sign-in failed: UNIQUE constraint failed: user.email"],
    [expect.stringMatching(/^The sign-in failed: .*Failed to check password/)],
    ["The sign-in failed: No connection to GitHub"],
  ]);
});

test("a bot cannot try a password or send an email", async () => {
  const client = createClient();
  const body = { email, password, type: "sign-in" };
  for (const path of [
    "/sign-in/email",
    "/email-otp/send-verification-otp",
    "/email-otp/request-password-reset",
  ]) {
    const tryWith = async (token: string) => {
      const headers = { [BOT_CHECK_HEADER]: token };
      return (await client.request(path, body, headers)).status;
    };
    expect(await tryWith("")).toBe(400);
    expect(await tryWith("a token of a bot")).toBe(403);
  }
  expect(client.emails).toEqual([]);
});

test("limit the tries of a visitor who fakes another address", async () => {
  const { request } = createClient();
  const tryToSignIn = async (visitor: string, forwardedFor: string) => {
    const headers = {
      "cf-connecting-ip": visitor,
      "x-forwarded-for": forwardedFor,
    };
    const body = { email, password };
    return (await request("/sign-in/email", body, headers)).status;
  };
  for (let i = 1; i <= 3; i++) {
    expect(await tryToSignIn("192.0.2.1", `198.51.100.${i}`)).toBe(401);
  }
  expect(await tryToSignIn("192.0.2.1", "198.51.100.4")).toBe(429);
  expect(await tryToSignIn("192.0.2.2", "198.51.100.1")).toBe(401);
});

const newPassword = "another long password for ada";

// A signed-in person, and what a program and the page for its code send.
async function createCli() {
  const client = createClient();
  const session = await client.signUp(password);
  const cookie = client.getCookie(session);
  const { id: userId } = await client.getUser(session);

  const start = async (body = {}, headers = {}): Promise<DeviceCodeAnswer> => {
    const fields = { client_id: CLIENT_ID, ...body };
    const response = await client.request("/device/code", fields, headers);
    expect(response.status).toBe(200);
    return response.json();
  };

  const open = (code: DeviceCodeAnswer, headers = {}) => {
    const path = `/device?user_code=${code.user_code}`;
    return client.request(path, undefined, { cookie, ...headers });
  };

  const answer = async (code: DeviceCodeAnswer, path = "/device/approve") => {
    expect((await open(code)).status).toBe(200);
    const body = { userCode: code.user_code };
    expect((await client.request(path, body, { cookie })).status).toBe(200);
  };

  const getToken = (code: DeviceCodeAnswer, headers = {}) => {
    const { device_code } = code;
    const grant_type = "urn:ietf:params:oauth:grant-type:device_code";
    const fields = { grant_type, device_code, client_id: CLIENT_ID };
    return client.request("/device/token", fields, headers);
  };

  const getSessions = () =>
    client.query("SELECT token, program FROM session WHERE program NOT NULL");

  return {
    client,
    cookie,
    userId,
    start,
    open,
    answer,
    getToken,
    getSessions,
  };
}

test("a program gets a session after the person allows it", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cli = await createCli();
  const { client } = cli;
  const code = await cli.start();
  const page = `${origin}/device/`;
  expect(code).toMatchObject({
    verification_uri: page,
    verification_uri_complete: `${page}?user_code=${code.user_code}`,
    expires_in: 30 * 60,
    interval: 5,
  });
  const waiting = await cli.getToken(code);
  expect(waiting.status).toBe(400);
  expect(await waiting.json()).toMatchObject({
    error: "authorization_pending",
  } satisfies DeviceTokenError);

  await cli.answer(code);
  vi.setSystemTime(Date.now() + code.interval * 1000);
  const response = await cli.getToken(code);
  expect(response.status).toBe(200);
  // A cookie would sign in to the website.
  expect(response.headers.getSetCookie()).toEqual([]);
  const { access_token, ...answer } = await response.json();
  expect(answer).toMatchObject({
    token_type: "Bearer",
    expires_in: 30 * 24 * 60 * 60,
  });
  expect(cli.getSessions()).toEqual([
    { token: access_token, program: CLIENT_ID },
  ]);
  // The code works once, and nothing of it stays.
  expect((await cli.getToken(code)).status).toBe(400);
  expect(client.query("SELECT * FROM device_code")).toEqual([]);

  const refused = await cli.start();
  await cli.answer(refused, "/device/deny");
  expect(await (await cli.getToken(refused)).json()).toMatchObject({
    error: "access_denied",
  } satisfies DeviceTokenError);
  expect(cli.getSessions()).toHaveLength(1);
});

test("the page shows which program asks, and the program cannot change it", async () => {
  const cli = await createCli();
  const { client } = cli;
  const getPlace = async (
    userAgent: string,
    country: string,
    clientName: string,
  ) => {
    const code = await cli.start(
      { user_id: "bob", scope: "Your own computer" },
      {
        "user-agent": userAgent,
        "cf-ipcountry": country,
        [CLIENT_HEADER]: clientName,
      },
    );
    const { scope } = await (await cli.open(code)).json();
    return JSON.parse(scope);
  };
  const userAgent = "ariakit/3.0.0-beta.1 (macOS)";
  for (const clientName of ["cli", "mcp"]) {
    expect(await getPlace(userAgent, "BR", clientName)).toEqual({
      client: clientName,
      system: "macOS",
      country: "BR",
    });
  }
  // Cloudflare writes XX for an unknown country.
  expect(
    await getPlace("ariakit/3.0.0 (your own computer)", "XX", "website"),
  ).toEqual({});

  // The library reads such a body again after our code.
  const fields = `client_id=${CLIENT_ID}&user_id=bob`;
  for (const type of [
    "application/x-www-form-urlencoded",
    "Application/JSON; a=application/X-www-form-urlencoded",
  ]) {
    const body = { client_id: CLIENT_ID, text: `&${fields}&text=` };
    const headers = { "content-type": type };
    const response = await client.request("/device/code", body, headers);
    expect(response.status).toBe(415);
  }
  const other = await client.request("/device/code", { client_id: "other" });
  expect(await other.json()).toMatchObject({ error: "invalid_client" });
});

// Each way to end all sign-ins of a person.
const ends = {
  "a new password": async ({ client }) => {
    await client.askForCode();
    return client.savePassword(newPassword);
  },
  "a sign-out on all devices": ({ client, cookie }) =>
    client.request("/revoke-sessions", {}, { cookie }),
  "a sign-out on all other devices": ({ client, cookie }) =>
    client.request("/revoke-other-sessions", {}, { cookie }),
  "the end of the account": ({ client, cookie, userId }) =>
    client.request("/delete-user", { userId, password }, { cookie }),
} satisfies Record<
  string,
  (cli: Awaited<ReturnType<typeof createCli>>) => Promise<Response>
>;

test.each(Object.entries(ends))(
  "%s ends a program at each step of its sign-in",
  async (_name, end) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // After the program got its token.
    const ready = await createCli();
    const code = await ready.start();
    await ready.answer(code);
    expect((await ready.getToken(code)).status).toBe(200);
    expect((await end(ready)).status).toBe(200);
    expect(ready.getSessions()).toEqual([]);

    // After the person allowed the code.
    const allowed = await createCli();
    const allowedCode = await allowed.start();
    await allowed.answer(allowedCode);
    expect((await end(allowed)).status).toBe(200);
    expect((await allowed.getToken(allowedCode)).status).toBe(400);
    expect(allowed.getSessions()).toEqual([]);

    // While the program gets its token.
    for (const query of [
      'insert into "device_code"',
      'delete from "device_code"',
      'insert into "session"',
    ]) {
      const cli = await createCli();
      const { client } = cli;
      const code = await cli.start();
      await cli.answer(code);
      let ended = new Response(null, { status: 500 });
      client.runBefore(query, async () => {
        ended = await end(cli);
      });
      const response = await cli.getToken(code);
      expect(response.ok).toBe(false);
      expect(ended.status).toBe(200);
      expect(cli.getSessions()).toEqual([]);
    }
  },
);

test.each(Object.entries(ends))(
  "%s ends a program that the person allows at the same time",
  async (_name, end) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cli = await createCli();
    const { client } = cli;
    const code = await cli.start();
    // Another device opens the code and allows it. Both requests check the
    // session before it ends, and write after that.
    const cookie = client.getCookie(await client.signIn(password));
    let ended = new Response(null, { status: 500 });
    client.runBefore('select "id", "device_code"', async () => {
      client.runBefore('update "device_code"', async () => {
        ended = await end(cli);
      });
      await cli.open(code, { cookie });
    });
    const body = { userCode: code.user_code };
    const allowed = await client.request("/device/approve", body, { cookie });
    expect(ended.status).toBe(200);
    expect(allowed.ok).toBe(false);
    expect((await cli.getToken(code)).status).toBe(400);
    expect(cli.getSessions()).toEqual([]);
  },
);

test("a program asks again when the person allows its code during a request", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cli = await createCli();
  const code = await cli.start();
  // The library read the code before the person allowed it, so this request has
  // no claim. A token now would skip that check.
  cli.client.runAfter('select "id", "device_code"', () => cli.answer(code));
  expect(await (await cli.getToken(code)).json()).toMatchObject({
    error: "authorization_pending",
  } satisfies DeviceTokenError);
  expect(cli.getSessions()).toEqual([]);

  vi.setSystemTime(Date.now() + code.interval * 1000);
  expect((await cli.getToken(code)).status).toBe(200);
  expect(cli.getSessions()).toHaveLength(1);
});

test.each(["/revoke-sessions", "/revoke-other-sessions"])(
  "%s ends a program that signs in before the sessions end",
  async (path) => {
    for (const hasToken of [true, false]) {
      const cli = await createCli();
      const { client, cookie } = cli;
      const other = await cli.start();
      await cli.answer(other);
      expect((await cli.getToken(other)).status).toBe(200);

      const code = await cli.start();
      client.runBefore('delete from "session"', async () => {
        await cli.answer(code);
        if (!hasToken) return;
        expect((await cli.getToken(code)).status).toBe(200);
      });
      expect((await client.request(path, {}, { cookie })).status).toBe(200);
      expect((await cli.getToken(code)).status).toBe(400);
      expect(cli.getSessions()).toEqual([]);
    }
  },
);

/** Signs a cookie as the library does. */
async function signCookie(name: string, value: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const text = encoder.encode(value);
  const signature = await crypto.subtle.sign("HMAC", key, text);
  const base64 = Buffer.from(signature).toString("base64");
  return `${name}=${encodeURIComponent(`${value}.${base64}`)}`;
}

test("the token of a program never opens the website", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cli = await createCli();
  const { client } = cli;
  const code = await cli.start();
  await cli.answer(code);
  const { access_token: token } = await (await cli.getToken(code)).json();
  const [name = ""] = cli.cookie.split("=");
  const [browser] = client.query(
    "SELECT token FROM session WHERE program IS NULL",
  );
  // So the signature below is a good one.
  expect(await signCookie(name, String(browser?.token))).toBe(cli.cookie);

  // The library renews a session after a day.
  for (const days of [0, 2]) {
    vi.setSystemTime(Date.now() + days * 24 * 60 * 60 * 1000);
    const headers = {
      authorization: `Bearer ${token}`,
      [CLIENT_HEADER]: "cli",
    };
    const answer = await answerCli(
      new Request(`${origin}/api/cli/v1/session`, { headers }),
      { database: client.database, store: createBucketStore(undefined) },
    );
    expect(await answer.json()).toEqual({ email, plus: false });
    expect(Object.fromEntries(answer.headers)).toEqual({
      "cache-control": "private, no-store",
      "content-type": "application/json",
    });

    const { user_code } = await cli.start();
    const forms: Record<string, string>[] = [
      { authorization: `Bearer ${token}` },
      { cookie: `${name}=${token}` },
      { cookie: await signCookie(name, token) },
    ];
    for (const headers of forms) {
      const session = await client.request("/get-session", undefined, headers);
      expect(await session.json()).toBeNull();
      for (const [path, body] of [
        ["/revoke-sessions", {}],
        ["/delete-user", { password }],
        ["/device/approve", { userCode: user_code }],
      ] as const) {
        const response = await client.request(path, body, headers);
        expect(response.status).toBe(401);
      }
    }
  }
  expect(cli.getSessions()).toHaveLength(1);
  expect(await client.getUser(await client.signIn(password))).toBeDefined();
});

test("20 people in one office sign in at the same time", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cli = await createCli();
  const office = { "cf-connecting-ip": "198.51.100.1" };
  const codes: DeviceCodeAnswer[] = [];
  for (let i = 0; i < 20; i++) {
    const code = await cli.start({}, office);
    codes.push(code);
    // The page loads again after the sign-in.
    expect((await cli.open(code, office)).status).toBe(200);
    expect((await cli.open(code, office)).status).toBe(200);
  }
  // Each program asks 360 times in the 30 minutes of its code. The time between
  // two requests never lets the count start again.
  const askAll = async () => {
    for (const code of codes) {
      vi.setSystemTime(Date.now() + 250);
      expect((await cli.getToken(code, office)).status).toBe(400);
    }
  };
  await askAll();
  cli.client.execute(
    `UPDATE rate_limit SET count = 359 * 20 WHERE key LIKE '%/device/token'`,
  );
  await askAll();
});

test("a new code deletes the old ones", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cli = await createCli();
  await cli.start();
  vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
  const { user_code } = await cli.start();
  const codes = cli.client.query("SELECT user_code FROM device_code");
  expect(codes).toEqual([{ user_code }]);
});
