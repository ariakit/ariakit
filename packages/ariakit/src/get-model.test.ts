import { mkdirSync, readdirSync, rmSync, utimesSync } from "node:fs";
import type * as os from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { getModel } from "./get-model.ts";
import { getModelHash } from "./model-cache.ts";
import type { Manifest } from "./protocol.ts";
import { getFiles } from "./requests.ts";
import {
  getModel as getFixtureModel,
  getVersion,
} from "./test-utils/fixtures.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";

// Each test has its own folders, so nothing else here needs it.
vi.mock("node:os", async (importOriginal) => ({
  ...(await importOriginal<typeof os>()),
  // As Node.js does for a user that the system does not know.
  homedir: () => {
    throw new Error("uv_os_homedir returned ENOENT");
  },
}));

const folder = "ariakit/models";

type Context = Awaited<ReturnType<typeof startSignedInServer>>;

async function getManifest() {
  const answer = await getFiles({ client: "cli", names: ["ui/*"] });
  if (!answer.ok) throw new Error(answer.message);
  return answer.value.manifest;
}

function load(manifest: Manifest, signal?: AbortSignal) {
  return getModel({ client: "cli", manifest, signal });
}

/** Which parts of a model the program loaded, and forgets them. */
function takeParts({ server }: Context) {
  const requests = server.requests.splice(0);
  return requests.flatMap(({ path }) => {
    const { pathname, searchParams } = new URL(path, server.url);
    return pathname.endsWith("/model") ? (searchParams.get("part") ?? "") : [];
  });
}

function getSavedFiles({ home }: Context) {
  return readdirSync(join(home.path, folder)).sort();
}

test("loads a model once, and keeps it for the next command", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  const value = getFixtureModel(getVersion("2026-12-15"));
  expect(await load(manifest)).toEqual({ ok: true, value });
  expect(takeParts(context)).toEqual(["free"]);
  expect(getSavedFiles(context)).toEqual([`${manifest.models.free}.json`]);
  expect(await load(manifest)).toEqual({ ok: true, value });
  expect(takeParts(context)).toEqual([]);
});

test("a stopped command loads no model, also from its file", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  const reason = new Error("stopped");
  await load(manifest);
  takeParts(context);
  await expect(load(manifest, AbortSignal.abort(reason))).rejects.toBe(reason);
});

test("loads a model again when its file is broken", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  await load(manifest);
  const path = `${folder}/${manifest.models.free}.json`;
  const text = context.home.read(path);
  context.home.write(path, text.slice(0, -10));
  takeParts(context);
  expect(await load(manifest)).toMatchObject({ ok: true });
  expect(takeParts(context)).toEqual(["free"]);
  expect(context.home.read(path)).toBe(text);
});

test("only a person with Ariakit Plus gets its components", async () => {
  await using context = await startSignedInServer();
  context.server.lockedNames = ["select"];
  const free = await load(await getManifest());
  if (!free.ok) throw new Error(free.message);
  expect(free.value.components).not.toContain("select");
  expect(takeParts(context)).toEqual(["free"]);

  context.server.plus = true;
  const manifest = await getManifest();
  const all = await load(manifest);
  if (!all.ok) throw new Error(all.message);
  expect(all.value.components).toContain("select");
  expect(takeParts(context)).toEqual(["plus"]);

  // The files of a person can still have a part that they cannot load again.
  context.server.plus = false;
  rmSync(join(context.home.path, folder, `${manifest.models.plus}.json`));
  expect(await load(manifest)).toMatchObject({ ok: false, code: "PLUS" });
});

test("a home folder that nobody can write to only costs time", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  // A file is in the place of the folder.
  context.home.write(folder, "");
  for (let i = 0; i < 2; i++) {
    expect(await load(manifest)).toMatchObject({ ok: true });
    expect(takeParts(context)).toEqual(["free"]);
  }
});

test("a user without a home folder loads the model each time", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  vi.stubEnv("XDG_CACHE_HOME", "");
  vi.stubEnv("LOCALAPPDATA", "");
  for (let i = 0; i < 2; i++) {
    expect(await load(manifest)).toMatchObject({ ok: true });
    expect(takeParts(context)).toEqual(["free"]);
  }
});

test("keeps only the newest models", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  mkdirSync(join(context.home.path, folder), { recursive: true });
  for (let i = 0; i < 12; i++) {
    const path = `${folder}/${getModelHash(`${i}`)}.json`;
    context.home.write(path, `${i}`);
    const time = new Date(2026, 0, 1 + i);
    utimesSync(join(context.home.path, path), time, time);
  }
  await load(manifest);
  const files = getSavedFiles(context);
  expect(files).toHaveLength(10);
  expect(files).toContain(`${manifest.models.free}.json`);
  expect(files).toContain(`${getModelHash("11")}.json`);
  expect(files).not.toContain(`${getModelHash("2")}.json`);
});

test("refuses a model that is not the one of the answer", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  const models = { free: getModelHash("another") };
  expect(await load({ ...manifest, models })).toEqual({
    ok: false,
    code: "SERVER",
    message: "Cannot read the answer of the server (status 200).",
  });
  expect(() => getSavedFiles(context)).toThrow("ENOENT");
});

test("a stopped request rejects with its reason", async () => {
  await using context = await startSignedInServer();
  const manifest = await getManifest();
  context.server.heldPath = "/api/cli/v1/model";
  context.server.requests.length = 0;
  const controller = new AbortController();
  const result = load(manifest, controller.signal);
  await expect.poll(() => context.server.requests).toHaveLength(1);
  const reason = new Error("The editor closed");
  controller.abort(reason);
  await expect(result).rejects.toBe(reason);
});
