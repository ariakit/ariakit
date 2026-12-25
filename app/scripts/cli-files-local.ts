/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Puts versions of our files for the CLI into the store of the development
// server, in place of the ones that it has:
//
//   pnpm -F app run cli-files-local <folder> [<folder>...]
//
// `cli-version` writes such a folder, and packages/ariakit/fixtures/versions
// has two small ones. The last folder is the latest version, so an older one in
// this place is a rollback. The server can run meanwhile.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import type { VersionList } from "ariakit/protocol";
import {
  manifestSchema,
  versionDocsSchema,
  versionFilesSchema,
} from "ariakit/protocol";

// The name in cloudflare.config.ts. `cf` never uses the network with `--local`.
const BUCKET = "ariakit-component-files-local";

const appDir = resolve(import.meta.dirname, "..");
const run = promisify(execFile);

function readJson(path: string): unknown {
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

function readVersion(dir: string) {
  const { version, commit } = manifestSchema.parse(
    readJson(join(dir, "manifest.json")),
  );
  versionDocsSchema.parse(readJson(join(dir, "docs.json")));
  const plusFiles = fs.globSync("plus/**/*.json", { cwd: dir });
  for (const file of ["files.json", ...plusFiles]) {
    versionFilesSchema.parse(readJson(join(dir, file)));
  }
  const files = ["manifest.json", "docs.json", "files.json", ...plusFiles];
  return { dir, id: version, commit, files };
}

async function putFile(key: string, file: string) {
  const options = ["--local", "--bucket-name", BUCKET, "--file", file];
  await run("cf", ["r2", "objects", "put", key, ...options], { cwd: appDir });
}

const { positionals } = parseArgs({ allowPositionals: true });
// pnpm runs this in the folder of the app, and the person can be elsewhere.
const cwd = process.env.INIT_CWD ?? process.cwd();
const versions = positionals.map((dir) => readVersion(resolve(cwd, dir)));
const latest = versions.at(-1);
if (!latest) throw new Error("Name one or more folders with a version");
if (new Set(versions.map(({ id }) => id)).size < versions.length) {
  throw new Error("Two folders have the same version");
}

const uploads = versions
  .flatMap(({ dir, id, files }) =>
    files.map((file) => [`versions/${id}/${file}`, join(dir, file)] as const),
  )
  .values();
// Each upload is a process, so only a few run at the same time. All loops take
// the next one from the same iterator.
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (const [key, file] of uploads) {
      await putFile(key, file);
    }
  }),
);
// The last one, so that the server never knows a version without its files.
const list: VersionList = {
  format: 1,
  latest: latest.id,
  versions: versions
    .map(({ id, commit }) => ({ id, commit }))
    .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })),
};
using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-files-local-"));
const listFile = join(tempDir.path, "versions.json");
fs.writeFileSync(listFile, JSON.stringify(list));
await putFile("versions.json", listFile);
console.log(
  `The development server has ${list.versions.map(({ id }) => id).join(", ")}, and the latest version is ${latest.id}`,
);
