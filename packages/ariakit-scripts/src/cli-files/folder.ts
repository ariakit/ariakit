import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
  versionGuidesSchema,
} from "ariakit/protocol";

export interface VersionFolder {
  id: string;
  commit: string;
  /**
   * The text of each file of the version. The manifest is the last one, because
   * it says that a version is complete.
   */
  files: Map<string, string>;
}

function assertSameNames(file: string, actual: object, expected: string[]) {
  const names = new Set(Object.keys(actual));
  const missing = expected.filter((name) => !names.delete(name));
  if (missing.length) {
    throw new Error(`${file} does not have ${missing.join(", ")}`);
  }
  if (!names.size) return;
  throw new Error(
    `${file} has ${[...names].join(", ")}, which the manifest does not have there`,
  );
}

/**
 * Reads a folder that `cli-version` wrote, and checks that it has everything
 * that its manifest names. A saved version never changes, so a missing file
 * would be missing forever.
 */
export function readVersionFolder(dir: string): VersionFolder {
  const readText = (name: string) => fs.readFileSync(join(dir, name), "utf8");
  const manifestText = readText("manifest.json");
  const manifest = manifestSchema.parse(JSON.parse(manifestText));
  const files = new Map<string, string>();
  const read = (name: string): unknown => {
    const text = readText(name);
    files.set(name, text);
    return JSON.parse(text);
  };
  const freeFiles = Object.entries(manifest.files)
    .filter(([, { license }]) => license === "MIT")
    .map(([id]) => id);
  assertSameNames(
    "files.json",
    versionFilesSchema.parse(read("files.json")),
    freeFiles,
  );
  const plusParts = Object.entries(manifest.files)
    .filter(([, { license }]) => license !== "MIT")
    .map(([id]) => id)
    .filter((id) => !id.startsWith("examples/"));
  if (plusParts.length) {
    const file = "plus/ui.json";
    assertSameNames(file, versionFilesSchema.parse(read(file)), plusParts);
  }
  for (const [name, item] of Object.entries(manifest.items)) {
    if (!item.plus || item.type !== "example") continue;
    const file = `plus/${name}.json`;
    assertSameNames(
      file,
      versionFilesSchema.parse(read(file)),
      item.own.filter((id) => !freeFiles.includes(id)),
    );
  }
  assertSameNames(
    "docs.json",
    versionDocsSchema.parse(read("docs.json")),
    Object.keys(manifest.items),
  );
  // The builder of an older commit does not write it.
  if (fs.existsSync(join(dir, "guides.json"))) {
    versionGuidesSchema.parse(read("guides.json"));
  }
  files.set("manifest.json", manifestText);
  return { id: manifest.version, commit: manifest.commit, files };
}

/**
 * Two builds of one commit have the same hash. It leaves out the id and the
 * names that are gone, because they also depend on the versions that the bucket
 * had at the time of the build.
 */
export function getVersionHash({ files }: VersionFolder) {
  const hash = createHash("sha256");
  for (const [name, text] of files) {
    let content = text;
    if (name === "manifest.json") {
      const { version, gone, ...manifest } = manifestSchema.parse(
        JSON.parse(text),
      );
      content = JSON.stringify(manifest);
    }
    hash.update(JSON.stringify([name, content]));
  }
  return hash.digest("hex");
}
