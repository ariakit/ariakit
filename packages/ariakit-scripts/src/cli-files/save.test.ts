import { join } from "node:path";
import { getVersion } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import {
  createBucketStore,
  openModel,
  readDocs,
  readFiles,
  readManifest,
  readPlusFiles,
  readVersionList,
} from "../../../../app/src/lib/versions.ts";
import type { Bucket } from "./bucket.ts";
import type { VersionFolder } from "./folder.ts";
import { readVersionFolder } from "./folder.ts";
import {
  findVersionId,
  listVersion,
  readListedVersions,
  readPreviousManifest,
  uploadVersion,
} from "./save.ts";

class MemoryBucket implements Bucket {
  files = new Map<string, string>();
  written: string[] = [];
  /** The writes that work. The next one fails, as when a job stops. */
  writesLeft = Number.POSITIVE_INFINITY;

  async read(path: string) {
    return this.files.get(path) ?? null;
  }

  async write(path: string, text: string) {
    if (!this.writesLeft) throw new Error("The job stopped");
    this.writesLeft--;
    this.written.push(path);
    this.files.set(path, text);
  }
}

const fixtures = join(
  import.meta.dirname,
  "../../../ariakit/fixtures/versions",
);

function createVersion(id: string, commit: string): VersionFolder {
  const { files } = readVersionFolder(join(fixtures, "2026-12-15"));
  const { manifest } = getVersion("2026-12-15");
  const gone = manifest.gone.map((entry) => ({ ...entry, since: id }));
  const text = JSON.stringify({ ...manifest, version: id, commit, gone });
  return { id, commit, files: new Map(files).set("manifest.json", text) };
}

async function saveVersion(bucket: Bucket, version: VersionFolder) {
  await uploadVersion(bucket, version);
  await listVersion(bucket, version.id);
}

/** What the server reads for a program that asks for the newest version. */
async function readLatest({ files }: MemoryBucket) {
  const store = createBucketStore({
    async get(path) {
      const text = files.get(path);
      if (text == null) return null;
      const body = new Blob([text]).stream();
      return { body, json: async () => JSON.parse(text) };
    },
  });
  const list = await readVersionList(store);
  if (!list) return null;
  const [manifest, model] = await Promise.all([
    readManifest(store, list.latest),
    openModel(store, list.latest, "free"),
    readFiles(store, list.latest),
    readDocs(store, list.latest),
    readPlusFiles(store, list.latest, "dialog/wizard"),
  ]);
  if (!model) throw new Error("The version has no model");
  return manifest.version;
}

function readList({ files }: MemoryBucket) {
  return JSON.parse(files.get("versions.json") ?? "null");
}

const day = new Date("2027-01-14T12:00:00Z");

test("shows a version only when all of its files are there", async () => {
  const first = createVersion("2027-01-14", "a");
  const second = createVersion("2027-01-15", "b");
  // Its files, and the list.
  const writes = second.files.size + 1;
  for (let i = 0; i < writes; i++) {
    const bucket = new MemoryBucket();
    await saveVersion(bucket, first);
    bucket.writesLeft = i;
    await expect(saveVersion(bucket, second)).rejects.toThrow(
      "The job stopped",
    );
    expect(await readLatest(bucket)).toBe(first.id);

    bucket.writesLeft = Number.POSITIVE_INFINITY;
    bucket.written = [];
    await saveVersion(bucket, second);
    expect(await readLatest(bucket)).toBe(second.id);
    expect(bucket.written).toHaveLength(writes - i);
  }
});

test("reads only a version that is in the list", async () => {
  const bucket = new MemoryBucket();
  const version = createVersion("2027-01-14", "a");
  const message = "The list of the bucket does not have version 2027-01-14";
  await expect(readListedVersions(bucket, version.id)).rejects.toThrow(message);
  await uploadVersion(bucket, version);
  await expect(readListedVersions(bucket, version.id)).rejects.toThrow(message);
  await listVersion(bucket, version.id);
  const saved = { id: version.id, commit: "a" };
  expect(await readListedVersions(bucket, version.id)).toEqual({
    listed: saved,
    latest: saved,
  });
});

test("lists no version without a complete upload", async () => {
  const bucket = new MemoryBucket();
  const version = createVersion("2027-01-14", "a");
  bucket.writesLeft = version.files.size - 1;
  await expect(uploadVersion(bucket, version)).rejects.toThrow();
  bucket.writesLeft = 1;
  await expect(listVersion(bucket, version.id)).rejects.toThrow(
    "Version 2027-01-14 is not complete",
  );
  expect(await readLatest(bucket)).toBeNull();
});

test("never changes a complete version", async () => {
  const bucket = new MemoryBucket();
  const version = createVersion("2027-01-14", "a");
  await uploadVersion(bucket, version);
  const saved = new Map(bucket.files);
  for (const name of version.files.keys()) {
    const text = `${version.files.get(name)}\n`;
    const files = new Map(version.files).set(name, text);
    await expect(uploadVersion(bucket, { ...version, files })).rejects.toThrow(
      `The bucket has version 2027-01-14 already, with another ${name}`,
    );
  }
  expect(bucket.files).toEqual(saved);
});

test("replaces the files of an upload that never ended", async () => {
  const bucket = new MemoryBucket();
  const first = createVersion("2027-01-14", "a");
  first.files.set("docs.json", "{}");
  bucket.writesLeft = first.files.size - 1;
  await expect(uploadVersion(bucket, first)).rejects.toThrow();
  bucket.writesLeft = Number.POSITIVE_INFINITY;

  expect(await findVersionId(bucket, { commit: "b", date: day })).toBe(
    "2027-01-14",
  );
  const second = createVersion("2027-01-14", "b");
  await saveVersion(bucket, second);
  expect(bucket.files.get("versions/2027-01-14/docs.json")).toBe(
    second.files.get("docs.json"),
  );
});

test("names a version after the day of its commit in UTC", async () => {
  const date = new Date("2027-01-14T23:30:00-05:00");
  expect(await findVersionId(new MemoryBucket(), { commit: "a", date })).toBe(
    "2027-01-15",
  );
});

test("keeps the id of a commit, and counts the other ones of that day", async () => {
  const bucket = new MemoryBucket();
  const findId = (commit: string) =>
    findVersionId(bucket, { commit, date: day });
  await saveVersion(bucket, createVersion(await findId("a"), "a"));
  // This one is complete, but its deploy stopped before the list.
  await uploadVersion(bucket, createVersion(await findId("b"), "b"));
  await saveVersion(bucket, createVersion(await findId("c"), "c"));
  expect(readList(bucket)).toEqual({
    format: 1,
    latest: "2027-01-14-3",
    versions: [
      { id: "2027-01-14", commit: "a" },
      { id: "2027-01-14-3", commit: "c" },
    ],
  });
  expect(await findId("a")).toBe("2027-01-14");
  expect(await findId("b")).toBe("2027-01-14-2");
  expect(await findId("c")).toBe("2027-01-14-3");
  expect(await findId("d")).toBe("2027-01-14-4");

  // Projects can have a version whose files are gone.
  bucket.files.delete("versions/2027-01-14/manifest.json");
  expect(await findId("d")).toBe("2027-01-14-4");
});

test("compares with the last version before the one of the commit", async () => {
  const bucket = new MemoryBucket();
  const readPreviousId = async (commit: string) =>
    (await readPreviousManifest(bucket, commit))?.gone[0]?.since;
  expect(await readPreviousId("a")).toBeUndefined();
  await saveVersion(bucket, createVersion("2027-01-14", "a"));
  await saveVersion(bucket, createVersion("2027-01-15", "b"));
  expect(await readPreviousId("a")).toBeUndefined();
  expect(await readPreviousId("b")).toBe("2027-01-14");
  expect(await readPreviousId("c")).toBe("2027-01-15");

  bucket.files.delete("versions/2027-01-15/manifest.json");
  expect(await readPreviousId("c")).toBe("2027-01-14");
  bucket.files.delete("versions/2027-01-14/manifest.json");
  expect(await readPreviousId("c")).toBeUndefined();
});

test("keeps a rollback when a deploy runs again", async () => {
  const bucket = new MemoryBucket();
  const second = createVersion("2027-01-15", "b");
  await saveVersion(bucket, createVersion("2027-01-14", "a"));
  await saveVersion(bucket, second);
  const list = JSON.stringify({ ...readList(bucket), latest: "2027-01-14" });
  bucket.files.set("versions.json", list);
  await saveVersion(bucket, second);
  expect(bucket.files.get("versions.json")).toBe(list);
  expect(await readListedVersions(bucket, second.id)).toEqual({
    listed: { id: "2027-01-15", commit: "b" },
    latest: { id: "2027-01-14", commit: "a" },
  });

  await saveVersion(bucket, createVersion("2027-01-16", "c"));
  expect(await readLatest(bucket)).toBe("2027-01-16");
});
