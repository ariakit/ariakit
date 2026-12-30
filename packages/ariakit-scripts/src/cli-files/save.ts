import type { VersionList } from "ariakit/protocol";
import { manifestSchema } from "ariakit/protocol";
import type { z } from "zod";
import { previousManifestSchema } from "../../../../app/src/lib/cli-version.ts";
import { readVersionList } from "../../../../app/src/lib/versions.ts";
import type { Bucket } from "./bucket.ts";
import type { VersionFolder } from "./folder.ts";

function readList(bucket: Bucket) {
  return readVersionList({
    async read(path) {
      const text = await bucket.read(path);
      return text === null ? null : JSON.parse(text);
    },
  });
}

/** The versions that programs can get, from the oldest to the newest. */
async function readVersions(bucket: Bucket) {
  return (await readList(bucket))?.versions ?? [];
}

/**
 * Returns the version with this id, and the one that programs get now. That is
 * another one after a later release, and after a rollback.
 */
export async function readListedVersions(bucket: Bucket, id: string) {
  const list = await readList(bucket);
  const listed = list?.versions.find((version) => version.id === id);
  const latest = list?.versions.find((version) => version.id === list.latest);
  if (!listed || !latest) {
    throw new Error(`The list of the bucket does not have version ${id}`);
  }
  return { listed, latest };
}

/** Returns null for a version that is not there, or not complete. */
async function readSavedManifest<T>(
  bucket: Bucket,
  id: string,
  schema: z.ZodType<T>,
) {
  const text = await bucket.read(`versions/${id}/manifest.json`);
  return text === null ? null : schema.parse(JSON.parse(text));
}

export interface CommitInfo {
  commit: string;
  date: Date;
}

/**
 * Returns the id for the version of a commit: its date in UTC, or the one that
 * the commit has already. When another commit of that day has it, the next one
 * ends with `-2`.
 */
export async function findVersionId(
  bucket: Bucket,
  { commit, date }: CommitInfo,
) {
  const versions = await readVersions(bucket);
  const known = versions.find((version) => version.commit === commit);
  if (known) return known.id;
  const day = date.toISOString().slice(0, 10);
  for (let i = 1; ; i++) {
    const id = i === 1 ? day : `${day}-${i}`;
    if (versions.some((version) => version.id === id)) continue;
    // A deploy can stop after the upload and before the list.
    const manifest = await readSavedManifest(bucket, id, manifestSchema);
    if (!manifest || manifest.commit === commit) return id;
  }
}

/**
 * Returns what a build needs of the last version before the one of the commit,
 * or null when there is none. Skips a version whose files are gone.
 */
export async function readPreviousManifest(bucket: Bucket, commit: string) {
  const versions = await readVersions(bucket);
  const index = versions.findIndex((version) => version.commit === commit);
  const earlier = index === -1 ? versions : versions.slice(0, index);
  for (const { id } of earlier.toReversed()) {
    const manifest = await readSavedManifest(
      bucket,
      id,
      previousManifestSchema,
    );
    if (manifest) return manifest;
  }
  return null;
}

/**
 * Uploads a version. Nobody sees it before `listVersion`. After an upload that
 * stopped, a second one writes only what is missing. A complete version never
 * changes, so other files for it are an error.
 */
export async function uploadVersion(
  bucket: Bucket,
  { id, files }: VersionFolder,
) {
  const isComplete =
    (await readSavedManifest(bucket, id, manifestSchema)) !== null;
  for (const [name, text] of files) {
    const path = `versions/${id}/${name}`;
    if ((await bucket.read(path)) === text) continue;
    if (isComplete) {
      throw new Error(
        `The bucket has version ${id} already, with another ${name}`,
      );
    }
    await bucket.write(path, text);
  }
}

/**
 * Makes an uploaded version the newest one. Does nothing when the list has it,
 * so a second run does not end a rollback.
 */
export async function listVersion(bucket: Bucket, id: string) {
  const versions = await readVersions(bucket);
  if (versions.some((version) => version.id === id)) return;
  const manifest = await readSavedManifest(bucket, id, manifestSchema);
  if (!manifest) throw new Error(`Version ${id} is not complete`);
  const list: VersionList = {
    format: 1,
    latest: id,
    versions: [...versions, { id, commit: manifest.commit }],
  };
  await bucket.write("versions.json", `${JSON.stringify(list, null, 2)}\n`);
}
