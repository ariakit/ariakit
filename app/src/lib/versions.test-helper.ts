/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fixturesPath } from "ariakit/test-utils/fixtures";
import type { VersionStore } from "./versions.ts";

export interface TestStore extends VersionStore {
  /** The JSON of each path in place of the one in the fixtures. */
  files: Record<string, unknown>;
  /** Each path that something asked for. */
  paths: string[];
}

/** A store with the versions of the fixtures, which a test can change. */
export function createTestStore(): TestStore {
  const files: TestStore["files"] = {};
  const paths: string[] = [];
  return {
    files,
    paths,
    async read(path) {
      paths.push(path);
      if (Object.hasOwn(files, path)) return files[path];
      const file = join(
        fixturesPath,
        "versions",
        path.replace("versions/", ""),
      );
      if (!existsSync(file)) return null;
      return JSON.parse(readFileSync(file, "utf8"));
    },
  };
}
