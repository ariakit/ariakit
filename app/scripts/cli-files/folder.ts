/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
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

/** Reads and checks a folder that `cli-version` wrote. */
export function readVersionFolder(dir: string): VersionFolder {
  const files = new Map<string, string>();
  const read = (name: string): unknown => {
    const text = fs.readFileSync(join(dir, name), "utf8");
    files.set(name, text);
    return JSON.parse(text);
  };
  const plusFiles = fs.globSync("plus/**/*.json", { cwd: dir });
  for (const name of ["files.json", ...plusFiles.sort()]) {
    versionFilesSchema.parse(read(name.replaceAll("\\", "/")));
  }
  versionDocsSchema.parse(read("docs.json"));
  const { version, commit } = manifestSchema.parse(read("manifest.json"));
  return { id: version, commit, files };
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
