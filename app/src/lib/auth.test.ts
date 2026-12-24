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
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { EmailMessage } from "./auth.ts";
import { createAuth, handleAuthRequest } from "./auth.ts";
import { BOT_CHECK_HEADER } from "./bot-check.ts";
import { createDatabase } from "./database.test-helper.ts";
import { passTeam } from "./teams.ts";

const origin = "https://next.ariakit.com";
const email = "ada@example.com";
const password = "a long password for ada";
const leakedPassword = "a password from a leak";
// The SHA-1 hash of that password, without the first five characters.
const leakedHashEnd = "A892A57A50C925481EB469649A95C8AC03C";
const botToken = "a token of a person";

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
      secret: "a secret that only this test uses",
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

  const signUp = (password: string, address = email) =>
    request("/sign-up/email", { name: "Ada", email: address, password });

  const askForCode = (address = email) =>
    request("/email-otp/request-password-reset", { email: address });

  const savePassword = (password: string, otp = getCode(), address = email) =>
    request("/email-otp/reset-password", { email: address, otp, password });

  const signIn = (password: string, address = email) =>
    request("/sign-in/email", { email: address, password });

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
    signUp,
    askForCode,
    savePassword,
    signIn,
    signInWithGitHub,
    getCookie,
    getUser,
  };
}

test("confirm the address before the first sign-in", async () => {
  const client = createClient();
  expect((await client.signUp(password)).status).toBe(200);
  expect((await client.signIn(password)).status).toBe(401);

  await client.askForCode();
  const otp = client.getCode();
  const wrong = await client.savePassword(
    password,
    otp === "000000" ? "111111" : "000000",
  );
  expect(wrong.status).toBe(400);
  expect(wrong.headers.getSetCookie()).toEqual([]);
  expect(client.emails).toEqual([
    {
      to: email,
      // Cloudflare keeps the subject, so it has no code.
      subject: "Your Ariakit code",
      text: expect.stringContaining(otp),
      html: expect.stringContaining(otp),
    },
  ]);
  // The password also signs in, without another bot check.
  const user = { email, emailVerified: true };
  const saved = await client.savePassword(password);
  expect(await client.getUser(saved)).toMatchObject(user);
  const signedIn = await client.signIn(password);
  expect(await client.getUser(signedIn)).toMatchObject(user);
  // The code works once.
  expect((await client.savePassword(password, otp)).status).toBe(400);
});

test("the person with the code decides the password", async () => {
  const client = createClient();
  const strangerPassword = "a password that a stranger knows";
  await client.signUp(strangerPassword);
  await client.signUp(password);
  await client.askForCode();

  // These send or accept codes that keep the password of the stranger.
  const otp = client.getCode();
  for (const path of [
    "/email-otp/send-verification-otp",
    "/email-otp/verify-email",
    "/sign-in/email-otp",
  ]) {
    expect((await client.request(path, { email, otp })).status).toBe(404);
  }
  expect((await client.savePassword(password)).status).toBe(200);
  expect((await client.signIn(strangerPassword)).status).toBe(401);
  expect((await client.signIn(password)).status).toBe(200);
});

test("no answer tells whether an address has an account", async () => {
  const client = createClient();
  const stranger = "stranger@example.com";
  const first = await client.signUp(password);
  const second = await client.signUp(password);
  expect(second.status).toBe(first.status);
  expect(Object.keys(await second.json())).toEqual(
    Object.keys(await first.json()),
  );

  const getAnswer = async (response: Response) => ({
    status: response.status,
    headers: [...response.headers],
    text: await response.text(),
  });
  const known = await getAnswer(await client.askForCode());
  expect(await getAnswer(await client.askForCode(stranger))).toEqual(known);
  expect(client.emails.map(({ to }) => to)).toEqual([email]);

  // The library stops counting after three tries.
  const wrong = client.getCode() === "000000" ? "111111" : "000000";
  for (let i = 0; i < 4; i++) {
    const answer = await client.savePassword(password, wrong);
    const strangerAnswer = await client.savePassword(password, wrong, stranger);
    expect(await getAnswer(answer)).toEqual(await getAnswer(strangerAnswer));
  }

  // A visitor signs up with both addresses, and then tries the same password.
  const visitorPassword = "a password that the visitor chose";
  await client.signUp(visitorPassword);
  await client.signUp(visitorPassword, stranger);
  const answer = await client.signIn(visitorPassword);
  const strangerAnswer = await client.signIn(visitorPassword, stranger);
  expect(await getAnswer(answer)).toEqual(await getAnswer(strangerAnswer));
});

test("reset the password with the code of either email", async () => {
  const client = createClient();
  await client.signUp(password);
  await client.askForCode();
  await client.savePassword(password);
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
  await client.askForCode();
  await client.savePassword(password);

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
  await client.savePassword(password);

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
  await client.askForCode();
  await client.savePassword(password);
  const session = await client.signIn(password);
  const send = (path: string, body: Record<string, string>) =>
    client.request(path, body, { cookie: client.getCookie(session) });

  // The first route would keep the sessions on other devices. The second one
  // would remove the password from an account that GitHub also opens.
  for (const path of ["/change-password", "/unlink-account"]) {
    expect((await send(path, {})).status).toBe(404);
  }

  expect((await send("/delete-user", {})).status).toBe(400);
  // The server cannot check whether there is a password.
  vi.spyOn(console, "error").mockImplementation(() => {});
  client.runBefore('select "id", "expires_at"', () =>
    Promise.reject(new Error("No connection to the database")),
  );
  expect((await send("/delete-user", {})).status).toBe(400);
  const wrong = { password: "not the password" };
  expect((await send("/delete-user", wrong)).status).toBe(400);
  expect(await client.getUser(session)).toMatchObject({ email });
  expect((await send("/delete-user", { password })).status).toBe(200);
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
  const body = { password: "another long password for ada" };
  const deleted = await client.request("/delete-user", body, { cookie });
  expect(deleted.status).toBe(200);
  expect(getOwners()).toEqual(others);
});

test("two first sign-ins with GitHub link the account once", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const client = createClient();
  await client.signUp(password);
  await client.askForCode();
  await client.savePassword(password);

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

  // A stranger signs up here with the address of Ada, who then uses GitHub.
  await client.signUp(password);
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
  const deleteUser = () => client.request("/delete-user", {}, { cookie });

  client.execute("UPDATE session SET created_at = created_at - 86400000");
  expect((await deleteUser()).status).toBe(400);
  client.execute("UPDATE session SET created_at = created_at + 86400000");
  expect((await deleteUser()).status).toBe(200);
  expect(await client.getUser(session)).toBeUndefined();
});

test("only the owner of an active team must pass it on before deleting the account", async () => {
  const client = createClient();
  const session = await client.signInWithGitHub();
  const cookie = client.getCookie(session);
  const deleteUser = () => client.request("/delete-user", {}, { cookie });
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
    deleteUser: () => client.request("/delete-user", {}, { cookie }),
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
  await Promise.all([client.signUp(password), client.signUp(password)]);
  // The service of leaked passwords is down.
  stubServices({ leaks: new Response(null, { status: 503 }) });
  expect((await client.signUp(password)).status).toBe(500);
  // After GitHub, the person must see a page.
  const response = await client.signInWithGitHub("offline");
  const location = response.headers.get("location");
  expect(location).toBe("/sign-in/?error=internal_server_error");
  expect(log.mock.calls).toEqual([
    ["Failed to create user UNIQUE constraint failed: user.email"],
    [expect.stringMatching(/^The sign-in failed: .*Failed to check password/)],
    ["The sign-in failed: No connection to GitHub"],
  ]);
});

test("a bot cannot sign up, try a password, or send an email", async () => {
  const client = createClient();
  const body = { name: "Ada", email, password };
  for (const path of [
    "/sign-up/email",
    "/sign-in/email",
    "/email-otp/request-password-reset",
  ]) {
    const tryWith = async (token: string) => {
      const headers = { [BOT_CHECK_HEADER]: token };
      return (await client.request(path, body, headers)).status;
    };
    expect(await tryWith("")).toBe(400);
    expect(await tryWith("a token of a bot")).toBe(403);
  }
  // The address has no account yet.
  await client.askForCode();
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
