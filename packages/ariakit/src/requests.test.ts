import { expect, test, vi } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { apiExamples, errorExamples, guideExample } from "./api-examples.ts";
import { send } from "./api.ts";
import { formatConfig } from "./config.ts";
import { serverCodes } from "./protocol.ts";
import type { ServerCode } from "./protocol.ts";
import { getDocs, getFiles, getGuide, getList } from "./requests.ts";
import { TEST_NOTICE } from "./test-utils/fixtures.ts";
import { createFolder } from "./test-utils/project.ts";
import {
  startFixedServer,
  startSignInServer,
  startSignedInServer,
} from "./test-utils/sign-in.ts";

test("returns the answers of the server", async () => {
  await using _context = await startSignedInServer();
  expect(await getList({ client: "cli", group: "dialog" })).toEqual({
    ok: true,
    value: apiExamples.list.answer,
  });
  expect(await getDocs({ client: "cli", name: "dialog" })).toEqual({
    ok: true,
    value: apiExamples.docs.answer,
  });
  expect(
    await getFiles({ client: "cli", names: ["navigation/top-bar"] }),
  ).toEqual({
    ok: true,
    value: apiExamples.files.answer,
  });
});

test("returns a guide only with Ariakit Plus", async () => {
  await using context = await startSignedInServer();
  const options = { client: "cli", topic: "design" } as const;
  expect(await getGuide(options)).toMatchObject({ ok: false, code: "PLUS" });
  context.server.plus = true;
  const { answer: value } = guideExample;
  expect(await getGuide(options)).toEqual({ ok: true, value });
});

test("sends the headers of the contract", async () => {
  await using context = await startSignedInServer();
  await getList({ client: "mcp" });
  for (const { headers } of context.server.requests) {
    expect(headers.authorization).toBe("Bearer token-1");
    expect(headers["x-ariakit-client"]).toBe("mcp");
    expect(headers["user-agent"]).toMatch(
      new RegExp(`^ariakit/${packageJson.version} \\(\\w+\\)$`),
    );
  }
});

test("puts the notice next to the value", async () => {
  await using context = await startSignedInServer({ plus: true });
  context.server.notice = TEST_NOTICE;
  const list = await getList({ client: "mcp" });
  expect(list).toMatchObject({ ok: true, notice: TEST_NOTICE });
});

test("asks for the version of the project", async () => {
  await using context = await startSignedInServer();
  using project = createFolder();
  const getVersions = async () => {
    const options = { client: "cli", project: project.path } as const;
    const list = await getList(options);
    const docs = await getDocs({ ...options, name: "dialog" });
    return [list, docs].map((result) => result.ok && result.value.version);
  };
  // Without ariakit.json, it is the newest one.
  expect(await getVersions()).toEqual(["2026-12-15", "2026-12-15"]);
  const folders = { examples: "a", components: "b", styles: "b" };
  const config = formatConfig({
    format: 1,
    version: "2026-12-01",
    css: "index.css",
    folders,
    endings: "keep",
    useClient: false,
    components: [],
  });
  project.write("ariakit.json", config);
  expect(await getVersions()).toEqual(["2026-12-01", "2026-12-01"]);

  project.write("ariakit.json", config.replace("css", "sass"));
  context.server.requests.length = 0;
  const result = await getList({ client: "cli", project: project.path });
  expect(result).toMatchObject({ ok: false, code: "CONFIG" });
  expect(context.server.requests).toEqual([]);
});

test("asks for the files of an update", async () => {
  await using context = await startSignedInServer();
  const result = await getFiles({
    client: "cli",
    names: ["ui/*", "dialog"],
    version: "2026-12-15",
    from: "2026-12-01",
    examples: false,
  });
  expect(result.ok).toBe(true);
  const { searchParams } = new URL(
    context.server.requests.at(-1)?.path ?? "",
    context.server.url,
  );
  expect(Object.fromEntries(searchParams)).toEqual({
    names: "ui/*,dialog",
    version: "2026-12-15",
    from: "2026-12-01",
    examples: "false",
  });
});

test("without a login, it only starts the sign-in", async () => {
  await using context = await startSignInServer();
  expect(await getList({ client: "cli" })).toMatchObject({
    ok: false,
    code: "SIGN_IN",
    data: { userCode: "BCDFGHJK" },
  });
  expect(context.getRequests()).toEqual(["POST /api/auth/device/code"]);
});

test("a call with a login makes one request", async () => {
  await using context = await startSignedInServer();
  await getList({ client: "cli" });
  await getDocs({ client: "cli", name: "dialog" });
  await getFiles({ client: "cli", names: ["dialog"] });
  // The docs without the source need no model.
  expect(context.getRequests()).toEqual([
    "GET /api/cli/v1/list?",
    "GET /api/cli/v1/docs?name=dialog",
    "GET /api/cli/v1/files?names=dialog",
  ]);
});

test("starts a new sign-in when the server refuses the login", async () => {
  await using context = await startSignInServer();
  context.writeLogin({ token: "old-token" });
  expect(await getList({ client: "cli" })).toMatchObject({
    code: "SIGN_IN",
    message: "Your login ended, so sign in again.",
    data: { userCode: "BCDFGHJK" },
  });
  expect(context.getRequests()).toEqual([
    "GET /api/cli/v1/list?",
    "POST /api/auth/device/code",
  ]);
});

test("takes the new login of another process", async () => {
  await using context = await startSignInServer();
  context.writeLogin({ token: "old-token" });
  context.server.heldPath = "/api/cli/v1/list";
  const result = getList({ client: "cli" });
  await expect.poll(() => context.server.requests).toHaveLength(1);
  context.writeLogin({ token: context.server.addLogin() });
  context.server.heldPath = null;
  expect(await result).toMatchObject({ ok: true });
  expect(context.getRequests()).toEqual([
    "GET /api/cli/v1/list?",
    "GET /api/cli/v1/list?",
  ]);
});

test("a name that only a newer version has needs an update", async () => {
  await using _context = await startSignedInServer();
  const version = "2026-12-01";
  const names = ["ui/button-group"];
  expect(await getFiles({ client: "cli", names, version })).toEqual({
    ok: false,
    code: "NEEDS_UPDATE",
    message: "Only the version 2026-12-15 or a newer one has ui/button-group.",
    data: { names, since: "2026-12-15" },
  });
});

test("says which names nobody knows", async () => {
  await using _context = await startSignedInServer();
  expect(await getDocs({ client: "cli", name: "dialogs" })).toEqual({
    ok: false,
    code: "NAME",
    message: "Unknown name: dialogs",
    data: { unknown: ["dialogs"], similar: ["dialog", "ui/dialog"] },
  });
});

test("makes a full address for Plus", async () => {
  await using context = await startSignedInServer();
  expect(await getFiles({ client: "cli", names: ["dialog/wizard"] })).toEqual({
    ok: false,
    code: "PLUS",
    message: "dialog/wizard needs Ariakit Plus.",
    data: {
      url: `${context.server.url}/plus`,
      command: "npx ariakit@latest add ui/button ui/dialog",
    },
  });
});

// The keys of a constant are strings for TypeScript.
const codes = Object.keys(serverCodes) as ServerCode[];

test.each(codes)("understands the error %s of the login", async (code) => {
  await using context = await startSignedInServer();
  context.server.error = code;
  const result = await getList({ client: "cli" });
  const { message } = errorExamples[code].answer;
  if (code === "SIGN_IN") {
    expect(result).toMatchObject({ code, data: { userCode: "BCDFGHJK" } });
  } else {
    expect(result).toMatchObject({ ok: false, code, message });
  }
});

test.each([
  [200, "<p>Sign in to the network of the hotel</p>"],
  [200, '{"version":1}'],
  [502, "Bad gateway"],
  [403, '{"code":"PLUS","message":"No url and no command."}'],
  [403, '{"code":"PLUS","message":"A.","url":"https://[a","command":"b"}'],
])("an answer that nobody can read (%i %s)", async (status, body) => {
  await using _server = await startFixedServer(status, body);
  expect(await getList({ client: "cli" })).toEqual({
    ok: false,
    code: "SERVER",
    message: `Cannot read the answer of the server (status ${status}).`,
  });
});

const stoppedRequests = {
  list: (signal: AbortSignal) => getList({ client: "mcp", signal }),
  docs: (signal: AbortSignal) =>
    getDocs({ client: "mcp", name: "dialog", signal }),
  files: (signal: AbortSignal) =>
    getFiles({ client: "mcp", names: ["dialog"], signal }),
};

test.each(Object.entries(stoppedRequests))(
  "a stopped request is no problem of the network (%s)",
  async (name, run) => {
    await using context = await startSignedInServer();
    context.server.heldPath = `/api/cli/v1/${name}`;
    const controller = new AbortController();
    const result = run(controller.signal);
    await expect.poll(() => context.server.requests).toHaveLength(1);
    const reason = new Error("The editor closed");
    controller.abort(reason);
    await expect(result).rejects.toBe(reason);
  },
);

test("a request with a signal still has its own limit", async () => {
  await using context = await startSignedInServer();
  const path = "/api/cli/v1/list";
  context.server.heldPath = path;
  const { signal } = new AbortController();
  const params = { client: "mcp", path, timeout: 50, signal } as const;
  expect(await send(params)).toEqual({
    ok: false,
    code: "NETWORK",
    message: `Cannot reach ${context.server.url} (no answer in time).`,
  });
});

test("does not read an answer that is far too long", async () => {
  await using _context = await startSignedInServer();
  const { fetch } = globalThis;
  const useLength = (length: number) =>
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      const response = await fetch(url, init);
      const text = await response.text();
      return new Response(text.padEnd(length), response);
    });
  using _spy = useLength(20_000_000);
  expect(await getList({ client: "cli" })).toMatchObject({ ok: true });
  using _longSpy = useLength(40_000_000);
  expect(await getList({ client: "cli" })).toMatchObject({ code: "SERVER" });
});
