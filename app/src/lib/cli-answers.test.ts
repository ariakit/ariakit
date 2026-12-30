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
  guideExample,
  plusWithoutComponents,
} from "ariakit/api-examples";
import type { Manifest } from "ariakit/protocol";
import { CLIENT_HEADER, manifestSchema } from "ariakit/protocol";
import {
  getVersion,
  lockComponents,
  versions,
} from "ariakit/test-utils/fixtures";
import { startServer } from "ariakit/test-utils/server";
import { eq } from "drizzle-orm";
import { afterEach, expect, test, vi } from "vitest";
import { user } from "./auth-schema.ts";
import { createCliApi, DAY, now } from "./cli-api.test-helper.ts";
import { purchase, seat, team } from "./db-schema.ts";
import { createBucketStore } from "./versions.ts";

const [oldVersion, newVersion] = versions;
const mcp = { [CLIENT_HEADER]: "mcp" };
const plusFile = "examples/dialog/wizard.tsx";

type Api = Awaited<ReturnType<typeof createCliApi>>;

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
    const { send } = await createCliApi(client);
    expect(await send(request)).toEqual({ status, answer });
  },
);

// A Plus example uses the dialog, so its error cannot suggest it.
const plusComponents = ["separator", "dialog"];

/** Changes the newest version, so that these components need Ariakit Plus. */
function setPlusComponents({ store }: Api, names: string[]) {
  if (!names.length) return;
  const { manifest, modelTexts } = lockComponents(
    getVersion(newVersion),
    names,
  );
  const path = `versions/${newVersion}`;
  store.files[`${path}/manifest.json`] = manifest;
  store.files[`${path}/model.json`] = JSON.parse(modelTexts.free);
  store.files[`${path}/plus-model.json`] = JSON.parse(modelTexts.plus ?? "");
}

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
    ...["design", "x", "constructor", ""].map(
      (topic) => `guide?topic=${topic}`,
    ),
    "model?",
    ...["free", "plus", "x"].map((part) => `model?part=${part}`),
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
  // Components that were free in the first version.
  {
    plus: false,
    client: "cli",
    latest: newVersion,
    lockedNames: plusComponents,
  },
  {
    plus: true,
    client: "cli",
    latest: newVersion,
    lockedNames: plusComponents,
  },
])(
  "all answers are the ones of the server of the contract: %o",
  async ({ plus, client: clientName, latest, lockedNames = [] }) => {
    using client = new DatabaseSync(":memory:");
    const api = await createCliApi(client);
    if (plus) await givePlus(api);
    const list = await api.store.read("versions.json");
    api.store.files["versions.json"] = Object.assign({}, list, { latest });
    setPlusComponents(api, lockedNames);
    await using server = await startServer();
    server.plus = plus;
    server.lockedNames = lockedNames;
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

test("a model comes as it is saved, and the server never reads it", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, ask } = await createCliApi(client);
  const { modelTexts } = getVersion(newVersion);
  const path = `/api/cli/v1/model?version=${newVersion}&part=free`;
  const response = await ask({ method: "GET", path, signedIn: true });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/json");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.text()).toBe(modelTexts.free);
  expect(store.paths).toEqual([
    "versions.json",
    `versions/${newVersion}/model.json`,
  ]);
  const signedOut = await ask({ method: "GET", path, signedIn: false });
  expect(signedOut.status).toBe(401);
});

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
    const api = await createCliApi(client);
    await change?.(api);
    const free = await api.get("files?names=dialog");
    expect(free.answer.files).toHaveProperty(["examples/dialog.tsx"]);
    const agent = await api.get("files?names=dialog", mcp);
    expect(agent.status).toBe(canRead ? 200 : 403);
    const locked = await api.get("files?names=dialog/wizard");
    expect(locked.status).toBe(canRead ? 200 : 403);
    expect(plusFile in (locked.answer.files ?? {})).toBe(canRead);
    // Everybody can read the docs.
    const { answer } = await api.get("docs?name=dialog/wizard");
    expect(answer.docs).toBeTruthy();
    expect(Object.keys(answer.source ?? {})).toEqual(canRead ? [plusFile] : []);
  },
);

test.each(Object.entries(people))(
  "%s gets the right guides",
  async (_name, { canRead, change }) => {
    using client = new DatabaseSync(":memory:");
    const api = await createCliApi(client);
    await change?.(api);
    // A person can send the header of each program.
    for (const headers of [{}, mcp]) {
      const { status, answer } = await api.get("guide?topic=design", headers);
      expect(status).toBe(canRead ? 200 : 403);
      expect(answer.text).toBe(canRead ? guideExample.answer.text : undefined);
    }
    // The server never even read it for another person.
    const path = `versions/${newVersion}/guides.json`;
    expect(api.store.paths.includes(path)).toBe(canRead);
  },
);

test("a person without an account gets nothing", async () => {
  using client = new DatabaseSync(":memory:");
  const { database, store, get } = await createCliApi(client);
  await database.delete(user).where(eq(user.id, "ada"));
  for (const path of [
    "list",
    "docs?name=dialog",
    "files?names=dialog",
    "files?names=dialog/wizard",
    "guide?topic=design",
    `model?version=${newVersion}&part=free`,
  ]) {
    expect((await get(path)).status).toBe(401);
    expect((await get(path, { authorization: "" })).status).toBe(401);
  }
  expect(store.paths).toEqual([]);
});

test("no answer for a free person has the text of a Plus example", async () => {
  using client = new DatabaseSync(":memory:");
  const api = await createCliApi(client);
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

test("no answer for a free person has the text of a Plus component", async () => {
  using client = new DatabaseSync(":memory:");
  const api = await createCliApi(client);
  const { store, get } = api;
  setPlusComponents(api, plusComponents);
  const code = "<ak.Role.hr ";
  for (const path of getPaths()) {
    if (path.includes(`version=${oldVersion}`)) continue;
    waitForLimit();
    const { answer } = await get(path);
    expect(JSON.stringify(answer)).not.toContain(code);
  }
  // The server never even read it.
  const plusPath = `versions/${newVersion}/plus-model.json`;
  expect(store.paths).not.toContain(plusPath);
  waitForLimit();
  const free = await get("files?names=ui/*");
  expect(free.status).toBe(200);
  // An update sees that the component is there, and that it needs Plus.
  expect(free.answer.manifest.items["ui/separator"].plus).toBe(true);
  expect(free.answer.manifest.models).not.toHaveProperty("plus");
  await givePlus(api);
  waitForLimit();
  const all = await get("files?names=ui/*");
  expect(all.answer.manifest.models).toHaveProperty("plus");
  const { answer } = await get(`model?version=${newVersion}&part=plus`);
  expect(JSON.stringify(answer)).toContain(code);
});

test("no address answers with a cookie or a token", async () => {
  using client = new DatabaseSync(":memory:");
  const { api, ask } = await createCliApi(client);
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

test("the error for an example that is only to read names it", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createCliApi(client);
  const { manifest } = getVersion(newVersion);
  const item = manifest.items["tabs/nextjs"];
  if (!item) throw new Error("The fixtures have no tabs/nextjs example");
  item.aliases = ["tabs/pages"];
  store.files[`versions/${newVersion}/manifest.json`] = manifest;
  const { answer } = await get("files?names=dialog,tabs/pages");
  expect(answer).toEqual(REQUEST.answer);
});

test("the docs have the packages of all files that are needed", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createCliApi(client);
  const { manifest } = getVersion(newVersion);
  // The button imports only the file that imports this one.
  const frame = manifest.files["components/frame.tsx"];
  if (!frame) throw new Error("The fixtures have no ui/frame");
  frame.packages = ["clava", "hast-util-to-html"];
  store.files[`versions/${newVersion}/manifest.json`] = manifest;
  const { answer } = await get("docs?name=ui/button");
  expect(answer.manifest.files).not.toHaveProperty(["components/frame.tsx"]);
  expect(Object.keys(answer.manifest.packages)).toEqual([
    "clava",
    "hast-util-to-html",
  ]);
});

test("a new version does not change the old ones", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createCliApi(client);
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
    files: { "examples/dialog.tsx": expect.any(String) },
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

const addedName = "ui/button-group";

interface HistoryParams {
  length: number;
  /** The index of the first version with `addedName`. */
  first: number;
  latest?: number;
  /** The indexes of the versions whose files are gone. */
  gone?: number[];
}

/** Saves versions of which the later ones have one name more. */
function saveHistory(
  { files, paths }: Api["store"],
  { length, first, latest = length - 1, gone = [] }: HistoryParams,
) {
  const ids = Array.from({ length }, (_, i) => `2027-01-14-${i + 1}`);
  const { manifest } = getVersion(newVersion);
  const { [addedName]: _, ...items } = manifest.items;
  for (const [i, version] of ids.entries()) {
    files[`versions/${version}/manifest.json`] = gone.includes(i)
      ? null
      : { ...manifest, version, ...(i < first && { items }) };
  }
  files["versions.json"] = {
    format: 1,
    latest: ids[latest],
    versions: ids.map((id) => ({ id, commit: id })),
  };
  return {
    getPath: (index: number) => `docs?name=${addedName}&version=${ids[index]}`,
    getIndex: (id: string) => ids.indexOf(id),
    /** The indexes of the manifests that something read. */
    getReads: () =>
      paths.flatMap((path) => {
        const [, id = "", name] = path.split("/");
        return name === "manifest.json" ? ids.indexOf(id) : [];
      }),
  };
}

test("reads only a few versions to find the first one with a name", async () => {
  for (const first of [1, 2, 24, 25, 26, 48, 49]) {
    using client = new DatabaseSync(":memory:");
    const { store, get } = await createCliApi(client);
    const { getPath, getIndex, getReads } = saveHistory(store, {
      length: 50,
      first,
    });
    const { status, answer } = await get(getPath(0));
    expect(status).toBe(404);
    expect(answer).toMatchObject({ code: "NAME", names: [addedName] });
    expect(getIndex(answer.since)).toBe(first);
    // The asked version, the latest one, and halves of the 48 between them.
    expect(getReads().length).toBeLessThanOrEqual(8);
  }
});

test.each([
  { title: "before", first: 3, gone: [2], since: 3 },
  { title: "two before", first: 4, gone: [2, 3], since: 4 },
  { title: "the first one with the name", first: 2, gone: [2], since: 3 },
  // Not the first one, but a project can get it.
  { title: "after", first: 1, gone: [3], since: 4 },
  { title: "each one between", first: 2, gone: [1, 2, 3, 4], since: 5 },
])(
  "names a version that has its files: $title is gone",
  async ({ first, gone, since }) => {
    using client = new DatabaseSync(":memory:");
    const { store, get } = await createCliApi(client);
    const history = saveHistory(store, { length: 6, first, gone });
    const { status, answer } = await get(history.getPath(0));
    expect({ status, code: answer.code }).toEqual({
      status: 404,
      code: "NAME",
    });
    expect(history.getIndex(answer.since)).toBe(since);
  },
);

test("names no version that an update does not reach", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createCliApi(client);
  const history = saveHistory(store, { length: 6, first: 4, latest: 2 });
  // The asked version is older than the latest one, the same, and newer.
  for (const index of [0, 2, 3]) {
    const { status, answer } = await get(history.getPath(index));
    expect(status).toBe(404);
    expect(answer).toMatchObject({ code: "NAME", similar: ["ui/button"] });
    expect(answer).not.toHaveProperty("since");
  }
});

test("a version whose files are gone does not exist", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createCliApi(client);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  store.files[`versions/${oldVersion}/manifest.json`] = null;
  for (const path of ["list?", "docs?name=dialog", "files?names=dialog"]) {
    expect(await get(`${path}&version=${oldVersion}`)).toEqual({
      status: 404,
      answer: {
        code: "VERSION",
        message: `The version ${oldVersion} does not exist.`,
      },
    });
    expect((await get(path)).status).toBe(200);
  }
  expect(log).not.toHaveBeenCalled();

  // The request is right, so this is a problem of the server.
  store.files[`versions/${newVersion}/manifest.json`] = null;
  expect(await get("list")).toMatchObject({
    status: 500,
    answer: { code: "SERVER" },
  });
  // A broken file is not a missing one.
  store.files[`versions/${oldVersion}/manifest.json`] = {};
  expect(await get(`list?version=${oldVersion}`)).toMatchObject({
    status: 500,
    answer: { code: "SERVER" },
  });
  expect(log).toHaveBeenCalledTimes(2);
  log.mockRestore();
});

test("a problem with a version between is an error", async () => {
  using client = new DatabaseSync(":memory:");
  const { store, get } = await createCliApi(client);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { getPath } = saveHistory(store, { length: 3, first: 2 });
  const path = "versions/2027-01-14-2/manifest.json";
  const { read } = store;
  store.files[path] = {};
  expect(await get(getPath(0))).toMatchObject({
    status: 500,
    answer: { code: "SERVER" },
  });
  store.read = async (file) => {
    if (file === path) throw new Error("The storage is down");
    return read(file);
  };
  expect(await get(getPath(0))).toMatchObject({
    status: 500,
    answer: { code: "SERVER" },
  });
  expect(log).toHaveBeenCalledTimes(2);
  log.mockRestore();
});

test("there is a clear answer before the first version", async () => {
  using client = new DatabaseSync(":memory:");
  const { api, send, get } = await createCliApi(client);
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
  const { api, ask } = await createCliApi(client);
  const { request, status, answer } = apiExamples.names;
  // The check of a release needs the version before that.
  api.isPublic = false;
  const hidden = await ask(request);
  expect(await hidden.json()).toEqual({ ...answer, names: {} });

  api.isPublic = true;
  const response = await ask(request);
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual(answer);
  expect(response.headers.get("cache-control")).toBe("public, max-age=300");
});

test("the MCP server needs Ariakit Plus even for free items", async () => {
  using client = new DatabaseSync(":memory:");
  const api = await createCliApi(client);
  const { get } = api;
  const paths = ["list", "docs?name=dialog", "files?names=dialog"];
  for (const path of paths) {
    const { status, answer } = await get(path);
    expect(status).toBe(200);
    expect(answer).not.toHaveProperty("notice");
    expect(await get(path, mcp)).toEqual({
      status: 403,
      answer: {
        code: "PLUS",
        message: "The MCP server needs Ariakit Plus.",
        url: "/plus",
        command: "npx ariakit@latest list",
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
