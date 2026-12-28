/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Name, VersionList } from "ariakit/protocol";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
  versionGuidesSchema,
  versionListSchema,
} from "ariakit/protocol";
import type { z } from "zod";

/**
 * Where the saved versions of our files are. The first part of
 * `ariakit/protocol` describes the files in it.
 */
export interface VersionStore {
  /** Returns the JSON of a file, or null when there is no such file. */
  read: (path: string) => Promise<unknown>;
}

/** The part of `R2Bucket` that this needs. */
export interface VersionBucket {
  get: (path: string) => Promise<{ json: () => Promise<unknown> } | null>;
}

/** Without a bucket, there is no saved version. */
export function createBucketStore(
  bucket: VersionBucket | undefined,
): VersionStore {
  return {
    async read(path) {
      const object = await bucket?.get(path);
      return object ? object.json() : null;
    },
  };
}

/** Returns null before the first saved version. */
export async function readVersionList(
  store: VersionStore,
): Promise<VersionList | null> {
  const list = await store.read("versions.json");
  return list == null ? null : versionListSchema.parse(list);
}

/** Reads a file of a version, or returns null when it is not there. */
async function findFile<T>(
  store: VersionStore,
  path: string,
  schema: z.ZodType<T>,
) {
  const file = await store.read(`versions/${path}`);
  return file == null ? null : schema.parse(file);
}

/** Reads a file that each version has. */
async function readFile<T>(
  store: VersionStore,
  path: string,
  schema: z.ZodType<T>,
) {
  const file = await findFile(store, path, schema);
  if (file == null) throw new Error(`The store has no versions/${path}`);
  return file;
}

/** Returns null for a version whose files are gone. */
export function findManifest(store: VersionStore, version: string) {
  return findFile(store, `${version}/manifest.json`, manifestSchema);
}

export function readManifest(store: VersionStore, version: string) {
  return readFile(store, `${version}/manifest.json`, manifestSchema);
}

export function readDocs(store: VersionStore, version: string) {
  return readFile(store, `${version}/docs.json`, versionDocsSchema);
}

/** The guides are only for a person with Ariakit Plus. */
export async function readGuides(store: VersionStore, version: string) {
  const path = `${version}/guides.json`;
  // A version from before the guides has no such file.
  return (await findFile(store, path, versionGuidesSchema)) ?? {};
}

/** The files of a version, without the ones that need Ariakit Plus. */
export function readFiles(store: VersionStore, version: string) {
  return readFile(store, `${version}/files.json`, versionFilesSchema);
}

/**
 * The files of one Plus example, or for the name `ui` the ones of all
 * components with Ariakit Plus. They are only for a person who has it.
 */
export function readPlusFiles(
  store: VersionStore,
  version: string,
  name: Name,
) {
  return readFile(store, `${version}/plus/${name}.json`, versionFilesSchema);
}
