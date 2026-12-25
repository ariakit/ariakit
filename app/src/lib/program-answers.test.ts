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
import {
  apiExamples,
  errorExamples,
  plusWithoutComponents,
} from "ariakit/api-examples";
import type { Manifest } from "ariakit/protocol";
import { BETA_NOTICE, CLIENT_HEADER, manifestSchema } from "ariakit/protocol";
import { getVersion, versions } from "ariakit/test-utils/fixtures";
import { startServer } from "ariakit/test-utils/server";
import { eq } from "drizzle-orm";
import { afterEach, expect, test, vi } from "vitest";
import { user } from "./auth-schema.ts";
import { purchase, seat, team } from "./db-schema.ts";
import { createProgramApi, DAY, now } from "./program-api.test-helper.ts";
import { createBucketStore } from "./versions.ts";

const [oldVersion, newVersion] = versions;
const mcp = { [CLIENT_HEADER]: "mcp" };
const plusFile = "examples/dialog/wizard.tsx";

type Api = Awaited<ReturnType<typeof createProgramApi>>;

afterEach(() => {
  vi.useRealTimers();
});

/** Lets a test send as many requests as it needs. */
function waitForLimit() {
  vi.setSystemTime(Date.now() + 1000);
}

async function givePlus({ database }: Api) {
  await database
    .insert(purchase)
    .values({ id: "own", userId: "ada", grantReason: "A gift" });
}

async function giveSeat({ database }: Api) {
  await database
    .insert(purchase)
    .values({ id: "team", license: "team", grantReason: "A gift" });
  await database.insert(team).values({
    id: "team",
    name: "Bob's Team",
    ownerId: "bob",
    purchaseId: "team",
  });
  await database.insert(seat).values({ teamId: "team", userId: "ada" });
}

const { list, docs, files } = apiExamples;
const { REQUEST, VERSION, NAME, PLUS } = errorExamples;

const answers = {
  list,
  docs,
  files,
  REQUEST,
  VERSION,
  NAME,
  PLUS,
  plusWithoutComponents,
};

test.each(Object.entries(answers))(
  "the answer of the example %s",
  async (_name, { request, status, answer }) => {
    using client = new DatabaseSync(":memory:");
    const { send } = await createProgramApi(client);
    expect(await send(request)).toEqual({ status, answer });
  },
);

/** Requests with each name and each option of the contract. */
function getPaths() {
  const names = versions.flatMap((version) =>
    Object.keys(getVersion(version).manifest.items),
  );
  names.push("dialog/drawer", "dialogs", "ui/dialogs", "constructor", "");
  const versionOptions = ["", ...versions, "2020-01-01"].map((version) =>
    version ? `&version=${version}` : "",
  );
  const paths = [
    "other",
    "list?",
    ...["dialog", "ui", "dialogs", "x"].map((group) => `list?group=${group}`),
    ...Array.from(new Set(names)).flatMap((name) => [
      `docs?name=${name}`,
      `files?names=${name}`,
      `files?names=${name}&examples=false`,
    ]),
    "files?names=ui/*",
    "files?names=ui/*,dialog,dialog/drawer",
    "files?names=dialog/wizard,ui/*,dialog,ui/separator",
    "files?names=dialog/wizard,ui/separator,dialog/side-sheet",
    "files?names=ui/button-group,ui/x",
    // Two problems at once, so the order of the checks counts.
    "files?names=tabs/nextjs,ui/x",
    "files?names=dialog/wizard,tabs/nextjs",
    "files?names=dialog/wizard,ui/x",
    `files?names=${Array(60).fill("dialog").join()}`,
    `files?names=${Array(61).fill("dialog").join()}`,
    ...versions.map((version) => `files?names=ui/*&from=${version}`),
    "files?names=ui/*&from=2020-01-01",
  ];
  return paths.flatMap((path) =>
    versionOptions.map((version) => `${path}${version}`),
  );
}

// The tests of the CLI run against the server of the contract, so both servers
// must say the same.
test.each([
  { plus: false, client: "cli", latest: newVersion },
  { plus: true, client: "mcp", latest: newVersion },
  // Before the second version, and after a rollback.
  { plus: false, client: "mcp", latest: oldVersion },
])(
  "all answers are the ones of the server of the contract: %o",
  async ({ plus, client: clientName, latest }) => {
    using client = new DatabaseSync(":memory:");
    const api = await createProgramApi(client);
    if (plus) await givePlus(api);
    const list = await api.store.read("versions.json");
    api.store.files["versions.json"] = Object.assign({}, list, { latest });
    await using server = await startServer();
    server.plus = plus;
    server.latest = latest;
    const headers = { [CLIENT_HEADER]: clientName };
    const authorization = `Bearer ${server.addLogin()}`;
    for (const path of getPaths()) {
      waitForLimit();
      const url = `${server.url}/api/cli/v1/${path}`;
      const expected = await fetch(url, {
        headers: { ...headers, authorization },
      });
      expect({ path, ...(await api.get(path, headers)) }).toEqual({
        path,
        status: expected.status,
        answer: await expected.json(),
      });
    }
  },
);

const people: Record<
  string,
  { canRead: boolean; change?: (api: Api) => Promise<unknown> }
> = {
  "a free person": { canRead: false },
  "a person with Plus": { canRead: true, change: givePlus },
  "a person whose Plus ended": {
    canRead: false,
    async change(api) {
      await givePlus(api);
      await api.database.update(purchase).set({ status: "refunded" });
    },
  },
  "a person with a seat in a team": { canRead: true, change: giveSeat },
  "a person without the seat again": {
    canRead: false,
    async change(api) {
      await giveSeat(api);
      await api.database.delete(seat).where(eq(seat.userId, "ada"));
    },
  },
};

test.each(Object.entries(people))(
  "%s gets the right examples",
  async (_name, { canRead, change }) => {
    using client = new DatabaseSync(":memory:");
    const api = await createProgramApi(client);
    await change?.(api);
    const free = await api.get("files?names=dialog");
    expect(free.answer.files).toHaveProperty(["examples/dialog.tsx"]);
    const locked = await api.get("files?names=dialog/wizard");
    expect(locked.status).toBe(canRead ? 200 : 403);
    expect(plusFile in (locked.answer.files ?? {})).toBe(canRead);
    // Everybody can read the docs.
    const { answer } = await api.get("docs?name=dialog/wizard");
    expect(answer.docs).toBeTruthy();
    expect(Object.keys(answer.source ?? {})).toEqual(canRead ? [plusFile] : []);
  },
);

test("a person without an account gets nothing", async () => {
  using client = new DatabaseSync(":memory:");
  const { database, store, get } = await createProgramApi(client);
  await database.delete(user).where(eq(user.id, "ada"));
  for (const path of [
    "list",
    "docs?name=dialog",
    "files?names=dialog",
    "files?names=dialog/wizard",
  ]) {
    expect((await get(path)).status).toBe(401);
    expect((await get(path, { authorization: "" })).status).toBe(401);
  }
  expect(store.paths).toEqual([]);
});

test("no answer for a free person has the text of a Plus example", async () => {
  using client = new DatabaseSync(":memory:");
  const api = await createProgramApi(client);
  const { store, get } = api;
  const marker = "only for Plus";
  const oldName = "dialog/old-wizard";
  for (const version of versions) {
    const path = `versions/${version}`;
    store.files[`${path}/plus/dialog/wizard.json`] = { [plusFile]: marker };
    const { manifest } = getVersion(version);
    Object.assign(manifest.items["dialog/wizard"] ?? {}, {
      aliases: [oldName],
    });
    store.files[`${path}/manifest.json`] = manifest;
  }
  const paths = getPaths();
  paths.push(`files?names=${oldName}`, `docs?name=${oldName}`);
  for (const headers of [{}, mcp]) {
    for (const path of paths) {
      waitForLimit();
      const { answer } = await get(path, headers);
      expect(JSON.stringify(answer)).not.toContain(marker);
    }
  }
  // The server never even read it.
  expect(store.paths.filter((path) => path.includes("plus"))).toEqual([]);

  await givePlus(api);
  const { answer } = await get(`files?names=${oldName}`);
  expect(answer.files[plusFile]).toBe(marker);
});

test("no address answers with a cookie or a token", async () => {
  using client = new DatabaseSync(":memory:");
  const { api, ask } = await createProgramApi(client);
  api.isPublic = true;
  // The sign-in library renews a session after a day, with a cookie.
  vi.setSystemTime(now + 2 * DAY);
  // The one that ends the session is the last one here.
  for (const { request, status } of Object.values(apiExamples)) {
    if (!request.path.startsWith("/api/cli/")) continue;
    const response = await ask(request);
    expect(response.status).toBe(status);
    expect(response.headers.getSetCookie()).toEqual([]);
    const text = JSON.stringify([...response.headers, await response.text()]);
    expect(text).not.toContain("token-mac");
  }
});

test("the CSS of an example comes also without the example", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createProgramApi(client);
  const { manifest } = getVersion(newVersion);
  const file = manifest.files["examples/navigation.tsx"];
  if (!file) throw new Error("The fixtures have no navigation example");
  file.styles = ["styles/button.css"];
  store.files[`versions/${newVersion}/manifest.json`] = manifest;
  const { answer } = await get("files?names=navigation&examples=false");
  expect(Object.keys(answer.files)).toEqual(["styles/button.css"]);
});

test("a new version does not change the old ones", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createProgramApi(client);
  const middleVersion = "2026-12-15-2";
  const lastVersion = "2026-12-15-3";
  const { manifest, docs, files } = getVersion(newVersion);
  const setVersion = (version: string, changes: Partial<Manifest> = {}) => {
    const path = `versions/${version}`;
    store.files[`${path}/manifest.json`] = manifestSchema.parse({
      ...manifest,
      version,
      ...changes,
    });
    store.files[`${path}/docs.json`] = docs;
    store.files[`${path}/files.json`] = files;
  };
  const { "ui/button-group": _, ...items } = manifest.items;
  setVersion(newVersion, { items });
  setVersion(middleVersion);
  setVersion(lastVersion);
  const saveList = (latest: string) => {
    const ids = [oldVersion, newVersion, middleVersion, lastVersion];
    const versions = ids.map((id) => ({ id, commit: id }));
    store.files["versions.json"] = { format: 1, latest, versions };
  };
  saveList(lastVersion);
  const old = await get(`files?names=dialog&version=${oldVersion}`);
  expect(old.answer).toMatchObject({
    version: oldVersion,
    latest: lastVersion,
    files: { "components/edge.ts": expect.any(String) },
  });

  // The first one with the name, not the last one.
  const path = `files?names=dialog,ui/button-group&version=${oldVersion}`;
  const error = { code: "NAME", names: ["ui/button-group"] };
  expect((await get(path)).answer).toMatchObject({
    ...error,
    since: middleVersion,
  });
  // After a rollback, an update does not reach that version.
  saveList(newVersion);
  const { answer } = await get(path);
  expect(answer).toMatchObject({ ...error, similar: ["ui/button"] });
  expect(answer).not.toHaveProperty("since");
  // A project that has it already gets no older one.
  expect(
    (await get(`files?names=ui/button-group&version=${middleVersion}`)).answer,
  ).toMatchObject({ version: middleVersion, latest: middleVersion });
});

test("there is a clear answer before the first version", async () => {
  using client = new DatabaseSync(":memory:");
  const { api, send, get } = await createProgramApi(client);
  const error = { code: "VERSION", message: "There is no version yet." };
  const bucket = { get: async () => null };
  for (const store of [
    createBucketStore(undefined),
    createBucketStore(bucket),
  ]) {
    Object.assign(api, { store, isPublic: true });
    for (const path of ["list", "docs?name=dialog", "files?names=dialog"]) {
      expect(await get(path)).toEqual({ status: 404, answer: error });
    }
    expect(await send(apiExamples.names.request)).toEqual({
      status: 200,
      answer: { version: null, commit: null, names: {} },
    });
  }
});

test("everybody can read the names when the CLI is public", async () => {
  using client = new DatabaseSync(":memory:");
  const { api, store, ask } = await createProgramApi(client);
  const { request, status, answer } = apiExamples.names;
  const hidden = await ask(request);
  expect(await hidden.json()).toEqual({
    version: null,
    commit: null,
    names: {},
  });
  expect(store.paths).toEqual([]);

  api.isPublic = true;
  const response = await ask(request);
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual(answer);
  expect(response.headers.get("cache-control")).toBe("public, max-age=300");
});

test("the MCP server can need Plus", async () => {
  using client = new DatabaseSync(":memory:");
  const api = await createProgramApi(client);
  const { get } = api;
  const paths = ["list", "docs?name=dialog", "files?names=dialog"];
  for (const path of paths) {
    expect((await get(path)).answer).not.toHaveProperty("notice");
    expect((await get(path, mcp)).answer.notice).toBe(BETA_NOTICE);
  }

  api.api.needsPlusForMCP = true;
  for (const path of paths) {
    expect((await get(path)).status).toBe(200);
    expect(await get(path, mcp)).toEqual({
      status: 403,
      answer: {
        code: "PLUS",
        message: "The MCP server needs Ariakit Plus.",
        url: "/plus",
        command: "npx ariakit@beta list",
      },
    });
  }
  // The other errors come first, and the sign-in works.
  expect((await get("docs?name=x", mcp)).answer.code).toBe("NAME");
  expect((await get("session", mcp)).answer.plus).toBe(false);

  await givePlus(api);
  for (const path of paths) {
    const { status, answer } = await get(path, mcp);
    expect(status).toBe(200);
    expect(answer).not.toHaveProperty("notice");
  }
});
