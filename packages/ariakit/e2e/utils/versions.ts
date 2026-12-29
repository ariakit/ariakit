import { run } from "../../../ariakit-scripts/src/cli-version-test/run.ts";
import { modelSchema } from "../../src/compose/model.ts";
import { manifestSchema, versionGuidesSchema } from "../../src/protocol.ts";
import type { VersionName } from "./context.ts";
import { getContext, rootPath } from "./context.ts";
import { readJson } from "./files.ts";

export function readVersion(name: VersionName) {
  const path = getContext().versionPaths[name];
  return {
    manifest: manifestSchema.parse(readJson(path, "manifest.json")),
    /** Of the free components. */
    model: modelSchema.parse(readJson(path, "model.json")),
  };
}

/** Empty in a checkout without the Plus examples, as in CI. */
export function readGuides(name: VersionName) {
  const path = getContext().versionPaths[name];
  return versionGuidesSchema.parse(readJson(path, "guides.json"));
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
