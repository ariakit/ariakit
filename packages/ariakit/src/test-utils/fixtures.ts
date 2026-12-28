import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FileId } from "../protocol.ts";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
  versionGuidesSchema,
  versionListSchema,
} from "../protocol.ts";

export const TEST_NOTICE = "This is a local version of Ariakit.";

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
    guides: versionGuidesSchema.parse(readJson(join(path, "guides.json"))),
    plus: versionFilesSchema.parse(Object.assign({}, ...plusFiles)),
  };
}

/** Changes a version, so that these components need Ariakit Plus in it. */
export function lockFiles(
  version: ReturnType<typeof getVersion>,
  ids: FileId[],
): ReturnType<typeof getVersion> {
  const { manifest, docs, guides, plus } = version;
  const files = { ...version.files };
  const locked: Record<FileId, string> = {};
  const infos = { ...manifest.files };
  for (const id of ids) {
    const info = infos[id];
    const text = files[id];
    if (!info || text == null) throw new Error(`There is no ${id}`);
    infos[id] = { ...info, license: "Ariakit Plus" };
    locked[id] = text;
    delete files[id];
  }
  const items = Object.fromEntries(
    Object.entries(manifest.items).map(([name, item]) => {
      const isLocked = ids.includes(item.entry);
      return [name, isLocked ? { ...item, plus: true as const } : item];
    }),
  );
  return {
    manifest: { ...manifest, items, files: infos },
    docs,
    guides,
    files,
    plus: { ...plus, ...locked },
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
