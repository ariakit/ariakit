import { run } from "../../../ariakit-scripts/src/cli-version-test/run.ts";
import type { FileId, Manifest, Name } from "../../src/protocol.ts";
import {
  manifestSchema,
  versionFilesSchema,
  versionGuidesSchema,
} from "../../src/protocol.ts";
import type { VersionName } from "./context.ts";
import { getContext, rootPath } from "./context.ts";
import { readJson } from "./files.ts";

export function readVersion(name: VersionName) {
  const path = getContext().versionPaths[name];
  return {
    manifest: manifestSchema.parse(readJson(path, "manifest.json")),
    files: versionFilesSchema.parse(readJson(path, "files.json")),
  };
}

/** Empty in a checkout without the Plus examples, as in CI. */
export function readGuides(name: VersionName) {
  const path = getContext().versionPaths[name];
  return versionGuidesSchema.parse(readJson(path, "guides.json"));
}

/** The files of the names, with their CSS files. */
export function getFileIds({ items, files }: Manifest, ...names: Name[]) {
  const ids = names.flatMap((name) => {
    const item = items[name];
    if (!item) throw new Error(`The version has no ${name}`);
    return item.files;
  });
  const styles = ids.flatMap((id) => files[id]?.styles ?? []);
  return Array.from(new Set<FileId>([...ids, ...styles]));
}

let saved = "";

/**
 * Gives the server these versions and no others. The last one is the newest, as
 * after a release.
 */
export async function saveVersions(...names: VersionName[]) {
  if (saved === names.join()) return;
  const { versionPaths } = getContext();
  const paths = names.map((name) => versionPaths[name]);
  await run(
    "pnpm",
    ["-F", "app", "run", "cli-files-local", ...paths],
    rootPath,
  );
  saved = names.join();
}
