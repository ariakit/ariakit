import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test, vi } from "vitest";
import {
  getLoginPath,
  lockLogin,
  readLogin,
  writeLogin,
} from "./login-file.ts";
import type { DeviceCodeAnswer } from "./protocol.ts";
import { continueSignIn, signIn } from "./sign-in.ts";
import { runInProcess, startSignInServer } from "./test-utils/sign-in.ts";

const codePath = "POST /api/auth/device/code";
const tokenPath = "POST /api/auth/device/token";
const sessionPath = "GET /api/cli/v1/session";

const session = { email: "ada@example.com", plus: false };

test("goes on with the same code until the person allows it", async () => {
  await using context = await startSignInServer();
  const { server, getRequests } = context;

  const first = await continueSignIn("cli");
  const data = {
    userCode: "BCDFGHJK",
    url: `${server.url}/device?user_code=BCDFGHJK`,
    expiresAt: expect.any(Number),
  };
  expect(first).toEqual({
    ok: false,
    code: "SIGN_IN",
    message: "You are not signed in.",
    data,
  });
  expect(await continueSignIn("mcp")).toEqual({
    ok: false,
    code: "SIGN_IN",
    message: "Nobody allowed the code BCDFGHJK yet.",
    data,
  });

  server.signIn = "allowed";
  expect(await continueSignIn("cli")).toEqual({ ok: true, value: session });
  expect(context.readLogin()).toEqual({ token: "token-1" });
  expect(getRequests()).toEqual([codePath, tokenPath, tokenPath, sessionPath]);

  // The next call only checks the login.
  expect(await continueSignIn("cli")).toEqual({ ok: true, value: session });
  expect(getRequests().slice(4)).toEqual([sessionPath]);
});

function createCodeAnswer(changes: Partial<DeviceCodeAnswer>) {
  return Response.json({
    device_code: "device-code",
    user_code: "BCDFGHJK",
    verification_uri: "https://next.ariakit.com/device",
    verification_uri_complete: "https://next.ariakit.com/device?user_code=A",
    expires_in: 1800,
    interval: 5,
    ...changes,
  } satisfies DeviceCodeAnswer);
}

test.each([
  ["https://next.ariakit.com/device?user_code=A", true],
  // The other address of the site.
  ["https://ariakit.com/device?user_code=A", true],
  ["https://ariakit.com.example/device?user_code=A", false],
  ["http://ariakit.com/device?user_code=A", false],
  ["blob:https://ariakit.com/device?user_code=A", false],
  ["javascript:alert(1)", false],
  ["/device?user_code=A", false],
])("shows only a link to our own site (%s)", async (link, isOwn) => {
  await using _context = await startSignInServer();
  vi.stubEnv("ARIAKIT_URL", "https://next.ariakit.com");
  const answer = createCodeAnswer({ verification_uri_complete: link });
  using _spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  expect(await continueSignIn("cli")).toMatchObject(
    isOwn ? { code: "SIGN_IN", data: { url: link } } : { code: "SERVER" },
  );
  expect(!!readLogin().pending).toBe(isOwn);
});

test.each([
  ["ABC123", true],
  ["abc123", false],
  ["ABC-123", false],
  ["ABC\n123", false],
  ["ABC\u001b[31m", false],
  ["", false],
])("shows only a normal code (%j)", async (code, isNormal) => {
  await using _context = await startSignInServer();
  vi.stubEnv("ARIAKIT_URL", "https://next.ariakit.com");
  const answer = createCodeAnswer({ user_code: code });
  using _spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  expect(await continueSignIn("cli")).toMatchObject(
    isNormal ? { data: { userCode: code } } : { code: "SERVER" },
  );
  expect(!!readLogin().pending).toBe(isNormal);
});

test("only the person can read the login file", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  if (process.platform === "win32") return;
  expect(statSync(context.loginPath).mode & 0o777).toBe(0o600);
  expect(statSync(`${context.home.path}/ariakit`).mode & 0o777).toBe(0o700);
});

test("does not ask the server before the time for it", async () => {
  await using context = await startSignInServer();
  const { server, getRequests } = context;
  server.interval = 5;
  await continueSignIn("cli");
  server.signIn = "allowed";
  expect(await continueSignIn("cli")).toMatchObject({
    code: "SIGN_IN",
    data: { userCode: "BCDFGHJK" },
  });
  expect(getRequests()).toEqual([codePath]);
});

test.each([
  ["denied", "Somebody refused the code BCDFGHJK, so there is a new one."],
  ["expired", "The code BCDFGHJK is too old, so there is a new one."],
] as const)("starts again when the code is %s", async (signIn, message) => {
  await using context = await startSignInServer();
  const { server, getRequests } = context;
  await continueSignIn("cli");
  server.signIn = signIn;
  expect(await continueSignIn("cli")).toMatchObject({
    ok: false,
    code: "SIGN_IN",
    message,
    data: { userCode: "BCDFGHJL" },
  });
  expect(getRequests()).toEqual([codePath, tokenPath, codePath]);
});

test("starts again without a request when the time is over", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  const { pending } = readLogin();
  writeLogin({ pending: pending && { ...pending, expiresAt: Date.now() - 1 } });
  expect(await continueSignIn("cli")).toMatchObject({
    message: "The code BCDFGHJK is too old, so there is a new one.",
    data: { userCode: "BCDFGHJL" },
  });
  expect(context.getRequests()).toEqual([codePath, codePath]);
});

test("waits as long as the server says", async () => {
  await using context = await startSignInServer();
  const { server } = context;
  await continueSignIn("cli");
  server.signIn = "limited";
  const before = Date.now();
  expect(await continueSignIn("cli")).toMatchObject({
    code: "SIGN_IN",
    data: { userCode: "BCDFGHJK" },
  });
  // The seconds are in a header of the answer.
  const { pending } = readLogin();
  expect(pending?.nextCheckAt).toBeGreaterThanOrEqual(before + 10_000);
});

test("never waits less than the interval", async () => {
  await using _context = await startSignInServer();
  await continueSignIn("cli");
  const { pending } = readLogin();
  if (!pending) throw new Error("There is no code");
  writeLogin({ pending: { ...pending, interval: 5 } });
  const before = Date.now();
  const answer = Response.json(
    { message: "Too many requests" },
    { status: 429, headers: { "X-Retry-After": "1" } },
  );
  using _spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  await continueSignIn("cli");
  const nextCheckAt = readLogin().pending?.nextCheckAt;
  expect(nextCheckAt).toBeGreaterThanOrEqual(before + 5_000);
});

test("a code that ended does not wait for its next check", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  const { pending } = readLogin();
  if (!pending) throw new Error("There is no code");
  const nextCheckAt = Date.now() + 60_000;
  const expiresAt = Date.now() - 1;
  writeLogin({ pending: { ...pending, nextCheckAt, expiresAt } });
  context.server.signIn = "expired";
  expect(await continueSignIn("cli")).toMatchObject({
    data: { userCode: "BCDFGHJL" },
  });
});

test("never waits for hours, also when the server says it", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  const before = Date.now();
  const answer = Response.json(
    { message: "Too many requests" },
    { status: 429, headers: { "X-Retry-After": "7200" } },
  );
  using _spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  expect(await continueSignIn("cli")).toMatchObject({ code: "SIGN_IN" });
  const { pending } = readLogin();
  expect(pending?.nextCheckAt).toBeLessThan(before + 10 * 60 * 1000);
  // The next call waits, and does not take the time for a wrong clock.
  await continueSignIn("cli");
  expect(context.getRequests()).toEqual([codePath]);
});

test("asks less often when it was too early for the server", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  // The server knows the time of a check only from here on.
  await continueSignIn("cli");
  expect(readLogin().pending?.interval).toBe(0);
  context.server.interval = 5;
  const before = Date.now();
  expect(await continueSignIn("cli")).toMatchObject({
    message: "Nobody allowed the code BCDFGHJK yet.",
  });
  const { pending } = readLogin();
  expect(pending?.interval).toBe(5);
  expect(pending?.nextCheckAt).toBeGreaterThanOrEqual(before + 5000);
});

test("says that there were too many sign-ins", async () => {
  await using context = await startSignInServer();
  context.server.signIn = "limited";
  expect(await continueSignIn("cli")).toEqual({
    ok: false,
    code: "LIMIT",
    message: "Too many sign-ins. Try again in 10 seconds.",
  });
});

test("starts again when the login ended", async () => {
  await using context = await startSignInServer();
  context.writeLogin({ token: "old-token" });
  expect(await continueSignIn("cli")).toMatchObject({
    ok: false,
    code: "SIGN_IN",
    message: "Your login ended, so sign in again.",
    data: { userCode: "BCDFGHJK" },
  });
  expect(context.readLogin()).not.toHaveProperty("token");
  expect(context.getRequests()).toEqual([sessionPath, codePath]);
});

test("keeps the login when the server has a problem", async () => {
  await using context = await startSignInServer();
  const token = context.server.addLogin();
  context.writeLogin({ token });
  context.server.error = "SERVER";
  expect(await continueSignIn("cli")).toMatchObject({ code: "SERVER" });
  expect(context.readLogin()).toEqual({ token });
});

test("says that the server did not answer", async () => {
  await using context = await startSignInServer();
  await context.server[Symbol.asyncDispose]();
  expect(await continueSignIn("cli")).toEqual({
    ok: false,
    code: "NETWORK",
    message: `Cannot reach ${context.server.url} (ECONNREFUSED).`,
  });
});

test("the code stays open when the server cannot check it", async () => {
  await using context = await startSignInServer();
  const { server } = context;
  const first = await continueSignIn("cli");
  const { pending } = readLogin();
  const before = Date.now();
  // Such as during a deployment.
  const answer = new Response("<p>Bad gateway</p>", { status: 502 });
  using _spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  expect(await continueSignIn("cli")).toEqual({
    ...first,
    message: "The server could not check the code BCDFGHJK (status 502).",
  });
  const later = readLogin().pending;
  expect(later).toEqual({ ...pending, nextCheckAt: expect.any(Number) });
  expect(later?.nextCheckAt).toBeGreaterThanOrEqual(before + 5000);

  context.writeLogin({ pending });
  server.signIn = "allowed";
  expect(await continueSignIn("cli")).toEqual({ ok: true, value: session });
});

test("asks later again when the server did not answer", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  await context.server[Symbol.asyncDispose]();
  const before = Date.now();
  expect(await continueSignIn("cli")).toMatchObject({ code: "NETWORK" });
  const { pending } = readLogin();
  expect(pending?.nextCheckAt).toBeGreaterThanOrEqual(before + 5000);
  expect(pending?.interval).toBe(0);
});

test.each([
  ["five minutes", 5],
  ["a month", 30 * 24 * 60],
])("asks the server when the clock was ahead by %s", async (_, minutes) => {
  await using context = await startSignInServer();
  context.server.interval = 5;
  await continueSignIn("cli");
  const { pending } = readLogin();
  if (!pending) throw new Error("There is no code");
  const time = minutes * 60 * 1000;
  const nextCheckAt = pending.nextCheckAt + time;
  const expiresAt = pending.expiresAt + time;
  writeLogin({ pending: { ...pending, nextCheckAt, expiresAt } });
  context.server.signIn = "allowed";
  expect(await continueSignIn("cli")).toEqual({ ok: true, value: session });
});

test.each([
  ["the code is used", "expired", tokenPath],
  ["it asks for a new code", "expired", codePath],
  ["nobody allowed the code yet", "waiting", tokenPath],
  ["its login ended", "waiting", codePath],
] as const)(
  "takes the token that another process saved while %s",
  async (_, signIn, path) => {
    await using context = await startSignInServer();
    const { server, getRequests } = context;
    await continueSignIn("cli");
    if (signIn === "waiting" && path === codePath) {
      context.writeLogin({ token: "old-token" });
    }
    server.signIn = signIn;
    const token = server.addLogin();
    const count = getRequests().length;
    const { fetch } = globalThis;
    using _spy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (...args) => {
        const response = await fetch(...args);
        // This happens when one of the two did not get the lock.
        if (getRequests().at(-1) === path) {
          context.writeLogin({ token });
        }
        return response;
      });
    expect(await continueSignIn("cli")).toEqual({ ok: true, value: session });
    expect(context.readLogin()).toEqual({ token });
    expect(getRequests().slice(count).slice(-2)).toEqual([path, sessionPath]);
  },
);

test("processes at once get the same code and the same login", async () => {
  await using context = await startSignInServer();
  const run = () => runInProcess("sign-in.ts", 'continueSignIn("cli")');
  const codes = await Promise.all([run(), run(), run()]);
  for (const result of codes) {
    expect(result).toMatchObject({ data: { userCode: "BCDFGHJK" } });
  }
  expect(context.getRequests().filter((path) => path === codePath)).toEqual([
    codePath,
  ]);

  context.server.signIn = "allowed";
  const logins = await Promise.all([run(), run(), run()]);
  expect(logins).toEqual(logins.map(() => ({ ok: true, value: session })));
  expect(context.readLogin()).toEqual({ token: "token-1" });
});

// The calls all read the login file before the first answer, so this does not
// depend on the start of a process.
test("calls at once ask for one code", async () => {
  await using context = await startSignInServer();
  const run = () => continueSignIn("cli");
  await Promise.all([run(), run(), run()]);
  expect(context.getRequests().filter((path) => path === codePath)).toEqual([
    codePath,
  ]);
});

test("a call that waits takes the login of another one", async () => {
  await using context = await startSignInServer();
  await continueSignIn("cli");
  context.server.signIn = "allowed";
  const results = await Promise.all([
    continueSignIn("cli"),
    wait(1).then(() => continueSignIn("mcp")),
  ]);
  expect(results).toEqual(results.map(() => ({ ok: true, value: session })));
});

test.each([
  ["a new code", "/api/auth/device/code", {}],
  ["the login", "/api/cli/v1/session", { token: "token-1" }],
])("a stopped call does not wait for %s", async (_name, path, login) => {
  await using context = await startSignInServer();
  context.writeLogin(login);
  context.server.heldPath = path;
  const controller = new AbortController();
  const result = signIn("mcp", controller.signal);
  await expect.poll(() => context.server.requests).toHaveLength(1);
  const reason = new Error("The editor closed");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
});

test("a stopped call does not wait for the lock", async () => {
  await using _context = await startSignInServer();
  await using _lock = await lockLogin();
  const controller = new AbortController();
  const result = signIn("mcp", controller.signal);
  // Now it waits. Nothing shows that from the outside.
  await wait(100);
  const reason = new Error("The editor closed");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
});

test("a stopped call keeps the login that the person just allowed", async () => {
  await using context = await startSignInServer();
  const { server, getRequests } = context;
  await continueSignIn("mcp");
  server.signIn = "allowed";
  server.heldPath = "/api/auth/device/token";
  const controller = new AbortController();
  const result = signIn("mcp", controller.signal);
  await expect.poll(getRequests).toContain(tokenPath);
  const reason = new Error("The editor closed");
  controller.abort(reason);
  server.heldPath = null;
  await expect(result).rejects.toBe(reason);
  expect(context.readLogin()).toEqual({ token: "token-1" });
  expect(await continueSignIn("mcp")).toEqual({ ok: true, value: session });
});

test("each address has a login of its own", async () => {
  await using context = await startSignInServer();
  const token = context.server.addLogin();
  context.writeLogin({ token });
  expect(readLogin()).toEqual({ token });

  vi.stubEnv("ARIAKIT_URL", "https://example.com");
  expect(readLogin()).toEqual({});

  // The two addresses of the site share one.
  vi.stubEnv("ARIAKIT_URL", "");
  writeLogin({ token: "site-token" });
  vi.stubEnv("ARIAKIT_URL", "https://ariakit.com/");
  expect(readLogin()).toEqual({ token: "site-token" });
  expect(JSON.parse(context.home.read("ariakit/login.json"))).toEqual({
    format: 1,
    logins: {
      [context.server.url]: { token },
      "https://ariakit.com": { token: "site-token" },
    },
  });
});

test.each(["", "{", '{"format":2,"logins":{}}'])(
  "a broken login file (%j) means that the person signs in again",
  async (text) => {
    await using context = await startSignInServer();
    context.home.write("ariakit/login.json", text);
    expect(await continueSignIn("cli")).toMatchObject({ code: "SIGN_IN" });
    expect(await continueSignIn("cli")).toMatchObject({
      data: { userCode: "BCDFGHJK" },
    });
  },
);

test("ignores a relative XDG_CONFIG_HOME", () => {
  vi.stubEnv("XDG_CONFIG_HOME", "config");
  expect(isAbsolute(getLoginPath())).toBe(true);
  vi.unstubAllEnvs();
});
