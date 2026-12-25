/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { join } from "node:path";
import { getVersion } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import type { VersionFolder } from "./folder.ts";
import { getVersionHash, readVersionFolder } from "./folder.ts";

const version = readVersionFolder(
  join(
    import.meta.dirname,
    "../../../packages/ariakit/fixtures/versions/2026-12-15",
  ),
);
const { manifest } = getVersion("2026-12-15");

function withFile(name: string, text: string): VersionFolder {
  return { ...version, files: new Map(version.files).set(name, text) };
}

function withManifest(change: object) {
  const text = JSON.stringify({ ...manifest, ...change });
  return withFile("manifest.json", text);
}

test("has the same hash when only the saved versions changed", () => {
  expect(manifest.gone).not.toEqual([]);
  const hash = getVersionHash(version);
  expect(getVersionHash(withManifest({ version: "2027-01-01-2" }))).toBe(hash);
  const gone = manifest.gone.slice(1);
  expect(getVersionHash(withManifest({ gone }))).toBe(hash);
});

test("has another hash when a file changed", () => {
  const hashes = new Set([getVersionHash(version)]);
  hashes.add(getVersionHash(withManifest({ commit: "b".repeat(40) })));
  for (const [name, text] of version.files) {
    if (name === "manifest.json") continue;
    hashes.add(getVersionHash(withFile(name, `${text}\n`)));
  }
  expect(hashes.size).toBe(version.files.size + 1);
});
