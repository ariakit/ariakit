import { expect, test } from "vitest";
import { placeFiles } from "../place-files.ts";
import { CLIENT_HEADER, CLIENT_ID } from "../protocol.ts";
import type { Client } from "../protocol.ts";
import { startServer } from "./server.ts";
import type { TestServer } from "./server.ts";

async function get(server: TestServer, path: string, client: Client = "cli") {
  const response = await fetch(`${server.url}/api/cli/v1/${path}`, {
    headers: {
      authorization: `Bearer ${server.addLogin()}`,
      [CLIENT_HEADER]: client,
    },
  });
  return response.json();
}

async function post(server: TestServer, path: string, deviceCode?: string) {
  const response = await fetch(`${server.url}/api/auth/device/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: CLIENT_ID, device_code: deviceCode }),
  });
  return response.json();
}

test("a sign-in ends in each way", async () => {
  await using server = await startServer();
  const { device_code: code, user_code: userCode } = await post(server, "code");
  expect(await post(server, "token", code)).toEqual({
    error: "authorization_pending",
  });
  expect(await post(server, "token", code)).toEqual({ error: "slow_down" });

  server.interval = 0;
  server.signIn = "allowed";
  const { access_token: token } = await post(server, "token", code);
  const session = `${server.url}/api/cli/v1/session`;
  const headers = { authorization: `Bearer ${token}`, [CLIENT_HEADER]: "cli" };
  expect((await fetch(session, { headers })).status).toBe(200);
  // The code works one time, and the login ends.
  expect(await post(server, "token", code)).toEqual({ error: "invalid_grant" });
  for (let i = 0; i < 2; i++) {
    const response = await fetch(session, { headers, method: "DELETE" });
    expect(response.status).toBe(204);
  }
  expect((await fetch(session, { headers })).status).toBe(401);
  server.error = "SERVER";
  const failed = await fetch(session, { headers, method: "DELETE" });
  expect(failed.status).toBe(500);

  for (const [signIn, error] of [
    ["denied", "access_denied"],
    ["expired", "expired_token"],
  ] as const) {
    server.signIn = signIn;
    const { device_code: code } = await post(server, "code");
    expect(await post(server, "token", code)).toEqual({ error });
  }
  // A program sees by the code that a new sign-in started.
  const next = await post(server, "code");
  expect(next.user_code).not.toBe(userCode);
  expect(next.verification_uri_complete).toContain(next.user_code);
  server.signIn = "limited";
  expect(await post(server, "token", code)).toEqual({
    message: "Too many requests. Please try again later.",
  });
});

test("the sign-in takes only JSON", async () => {
  await using server = await startServer();
  const url = `${server.url}/api/auth/device/code`;
  const body = new URLSearchParams({ client_id: CLIENT_ID });
  const response = await fetch(url, { method: "POST", body });
  expect(response.status).toBe(415);
});

test.each(["", "{", "null"])(
  "the sign-in answers a broken body (%j)",
  async (body) => {
    await using server = await startServer();
    const response = await fetch(`${server.url}/api/auth/device/code`, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body,
    });
    expect(response.status).toBe(400);
  },
);

test("the newest version is never older than the asked one", async () => {
  await using server = await startServer();
  const [first, second] = ["2026-12-01", "2026-12-15"];
  expect(await get(server, `list?version=${first}`)).toMatchObject({
    version: first,
    latest: second,
  });
  server.latest = "2026-12-01";
  expect(await get(server, "list")).toMatchObject({
    version: first,
    latest: first,
  });
  expect(await get(server, `list?version=${second}`)).toMatchObject({
    version: second,
    latest: second,
  });
  server.latest = null;
  expect(await get(server, "list")).toMatchObject({ code: "VERSION" });
  expect(await get(server, "names")).toEqual({
    version: null,
    commit: null,
    names: {},
  });
});

test("ui/* brings all files and hints, but no examples", async () => {
  await using server = await startServer();
  const { manifest, files } = await get(server, "files?names=ui/*");
  expect(Object.keys(files)).toEqual([
    "components/button-group.tsx",
    "components/button.styles.ts",
    "components/button.tsx",
    "components/dialog.styles.ts",
    "components/dialog.tsx",
    "components/separator.styles.ts",
    "components/separator.tsx",
    "styles/button.css",
    "styles/dialog.css",
    "styles/ui.css",
    "utils/highlight.server.ts",
    "utils/use-description.ts",
  ]);
  expect(Object.keys(manifest.files)).toEqual(Object.keys(files));
  expect(manifest.gone).toMatchObject([{ names: ["edge"] }]);
});

// `add` and `docs` have only the answer about the new name.
test.each(["files?names=ui/separator", "docs?name=ui/separator"])(
  "%s is enough to write the imports as the project does",
  async (path) => {
    await using server = await startServer();
    const { manifest, files, source } = await get(server, path);
    const folders = {
      examples: "src/components",
      components: "src/components/ui",
      styles: "src/components/ui",
      utils: "src/components/ui/utils",
    };
    const result = placeFiles({
      manifest,
      files: files ?? source,
      folders,
      endings: "remove",
      useClient: false,
      packages: [],
      existing: {
        "components/button.tsx":
          'import { button } from "@/components/ui/button.styles";\n',
      },
    });
    expect(result["src/components/ui/separator.tsx"]).toContain(
      'from "@/components/ui/separator.styles"',
    );
  },
);

test("a Plus example needs Plus, but its components do not", async () => {
  await using server = await startServer();
  const path = "files?names=dialog/wizard";
  expect(await get(server, path)).toMatchObject({ code: "PLUS" });
  expect(await get(server, "docs?name=dialog/wizard")).toMatchObject({
    source: null,
  });
  const { files } = await get(server, `${path}&examples=false`);
  expect(files).toHaveProperty(["components/dialog.tsx"]);
  expect(files).not.toHaveProperty(["examples/dialog/wizard.tsx"]);

  server.plus = true;
  const answer = await get(server, path);
  expect(answer.files).toHaveProperty(["examples/dialog/wizard.tsx"]);
});

test("the command for a Plus example keeps the other names", async () => {
  await using server = await startServer();
  const path = "files?names=dialog,dialog/wizard,ui/separator,ui/button";
  expect(await get(server, path)).toMatchObject({
    code: "PLUS",
    command: "npx ariakit@latest add dialog ui/button ui/dialog ui/separator",
  });
  // `ui/*` has the other components already.
  expect(await get(server, `${path},ui/*`)).toMatchObject({
    code: "PLUS",
    command: 'npx ariakit@latest add "ui/*" dialog',
  });
});

test("docs name a component when only its styles are imported", async () => {
  await using server = await startServer();
  expect(await get(server, "docs?name=navigation/top-bar")).toMatchObject({
    components: ["ui/separator"],
  });
});

test("a name can be old, or newer than the version", async () => {
  await using server = await startServer();
  expect(await get(server, "docs?name=dialog/drawer")).toMatchObject({
    name: "dialog/side-sheet",
  });
  const path = "files?version=2026-12-01&names=ui/button-group";
  expect(await get(server, path)).toEqual({
    code: "NAME",
    message: "Unknown name: ui/button-group",
    names: ["ui/button-group"],
    since: "2026-12-15",
  });
  // An update would not help with a name that no version has.
  expect(await get(server, `${path},ui/buton`)).toEqual({
    code: "NAME",
    message: "Unknown name: ui/buton",
    names: ["ui/buton"],
    similar: [],
  });
  // After a rollback, an update does not bring the newer version.
  server.latest = "2026-12-01";
  expect(await get(server, path)).toEqual({
    code: "NAME",
    message: "Unknown name: ui/button-group",
    names: ["ui/button-group"],
    similar: ["ui/button"],
  });
});

test("an old plan does not move a project back", async () => {
  await using server = await startServer();
  const path = (version: string, from: string) =>
    `files?names=ui/*&version=${version}&from=${from}`;
  const [first, second] = ["2026-12-01", "2026-12-15"];
  expect(await get(server, path(first, second))).toMatchObject({
    code: "REQUEST",
  });
  for (const [version, from] of [
    [second, first],
    [second, second],
  ] as const) {
    expect(await get(server, path(version, from))).toMatchObject({ version });
  }
});

test("only the MCP server needs Plus to list the names", async () => {
  await using server = await startServer();
  const list = await get(server, "list");
  expect(list.items).toBeDefined();
  expect(await get(server, "list", "mcp")).toMatchObject({ code: "PLUS" });
  server.plus = true;
  expect(await get(server, "list", "mcp")).toEqual(list);
});

test("a bad request comes before the version, and that before the name", async () => {
  await using server = await startServer();
  const code = async (path: string) => (await get(server, path)).code;
  expect(await code("files?version=2000-01-01")).toBe("REQUEST");
  expect(await code("docs?version=2000-01-01")).toBe("REQUEST");
  expect(await code("files?version=2000-01-01&names=nope")).toBe("VERSION");
  expect(await code("files?names=nope")).toBe("NAME");
  // The first name is read-only.
  expect(await code("files?names=tabs/nextjs,nope")).toBe("NAME");
  expect(await code("files?names=tabs/nextjs")).toBe("REQUEST");
});
