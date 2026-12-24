import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FileId } from "../protocol.ts";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
  versionListSchema,
} from "../protocol.ts";

export const fixturesPath = join(import.meta.dirname, "../../fixtures");

const versionsPath = join(fixturesPath, "versions");

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** The first version of the fixtures, and the second one, which is newer. */
export const versions = ["2026-12-01", "2026-12-15"] as const;

export type Version = (typeof versions)[number];

export const versionList = versionListSchema.parse(
  readJson(join(versionsPath, "versions.json")),
);

/** Reads one version of the fixtures. `plus` has the files of Plus examples. */
export function getVersion(version: Version) {
  const path = join(versionsPath, version);
  const plusFiles = globSync("plus/**/*.json", { cwd: path }).map((file) =>
    versionFilesSchema.parse(readJson(join(path, file))),
  );
  return {
    manifest: manifestSchema.parse(readJson(join(path, "manifest.json"))),
    files: versionFilesSchema.parse(readJson(join(path, "files.json"))),
    docs: versionDocsSchema.parse(readJson(join(path, "docs.json"))),
    plus: versionFilesSchema.parse(Object.assign({}, ...plusFiles)),
  };
}

/** The files with these ids, also the ones of Plus examples. */
export function getFiles(version: Version, ids: Iterable<FileId>) {
  const { files, plus } = getVersion(version);
  const all = { ...files, ...plus };
  const result: Record<FileId, string> = {};
  for (const id of ids) {
    const text = all[id];
    if (text == null) throw new Error(`${version} has no file ${id}`);
    result[id] = text;
  }
  return result;
}
