/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Saves a version of our files for the CLI. A release runs these commands with
// `pnpm -F app run`, in this order:
//
// - `cli-files wait` waits until npm has our packages of this checkout.
// - `cli-files build --dir <folder>` builds the version of the commit, with the
//   id that it gets and with a check against the last saved version.
// - `cli-files upload --dir <folder>` saves its files. No program sees them
//   yet.
// - `cli-files list --dir <folder>` makes it the newest version for everybody.
//
// Each of them can run again after a failure. When `build` stopped while it
// wrote the files, delete the folder first. All but `wait` need the bucket:
//
// - `COMPONENT_FILES_ENDPOINT`, such as
//   https://<account>.r2.cloudflarestorage.com
// - `COMPONENT_FILES_BUCKET`
// - `COMPONENT_FILES_ACCESS_KEY_ID` and `COMPONENT_FILES_SECRET_ACCESS_KEY`.
//   For `build`, a key that can only read is enough.
//
// `NPM_REGISTRY` is another address for npm, for tests.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readPackages } from "../cli-version-test/packages.ts";
import { createBucket } from "./bucket.ts";
import { readVersionFolder } from "./folder.ts";
import {
  findVersionId,
  listVersion,
  readPreviousManifest,
  uploadVersion,
} from "./save.ts";
import { waitForPackages } from "./wait-for-packages.ts";

const rootDir = resolve(import.meta.dirname, "../../..");

function getEnvironmentVariable(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

function getBucket() {
  return createBucket({
    endpoint: getEnvironmentVariable("COMPONENT_FILES_ENDPOINT"),
    name: getEnvironmentVariable("COMPONENT_FILES_BUCKET"),
    accessKeyId: getEnvironmentVariable("COMPONENT_FILES_ACCESS_KEY_ID"),
    secretAccessKey: getEnvironmentVariable(
      "COMPONENT_FILES_SECRET_ACCESS_KEY",
    ),
  });
}

function getCommit() {
  const output = execFileSync(
    "git",
    ["-C", rootDir, "show", "--no-patch", "--format=%H %cI", "HEAD"],
    { encoding: "utf8" },
  );
  const [commit, date] = output.trim().split(" ");
  if (!commit || !date) throw new Error("Git returned no commit");
  return { commit, date: new Date(date) };
}

async function wait() {
  const packages = Array.from(readPackages().values()).filter(
    ({ name, private: isPrivate }) =>
      name.startsWith("@ariakit/") && !isPrivate,
  );
  await waitForPackages(packages, {
    registry: process.env.NPM_REGISTRY || "https://registry.npmjs.org",
    timeout: 20 * 60 * 1000,
    interval: 15 * 1000,
  });
  console.log(`npm has all ${packages.length} packages`);
}

async function build(dir: string) {
  const bucket = getBucket();
  const commit = getCommit();
  const id = await findVersionId(bucket, commit);
  const previous = await readPreviousManifest(bucket, commit.commit);
  const args = ["--version", id, "--out", dir];
  using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-files-"));
  if (previous) {
    const path = join(tempDir.path, "manifest.json");
    fs.writeFileSync(path, JSON.stringify(previous));
    args.push("--previous", tempDir.path);
  }
  const script = resolve(import.meta.dirname, "../cli-version.ts");
  execFileSync(process.execPath, [script, ...args], { stdio: "inherit" });
}

async function upload(dir: string) {
  const version = readVersionFolder(dir);
  await uploadVersion(getBucket(), version);
  console.log(`Saved the files of version ${version.id}`);
}

async function list(dir: string) {
  const { id } = readVersionFolder(dir);
  await listVersion(getBucket(), id);
  console.log(`Version ${id} is in the list`);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { dir: { type: "string" } },
});

function getDir() {
  if (!values.dir) throw new Error("--dir needs the folder of a version");
  // pnpm runs this in the folder of the app, and the person can be elsewhere.
  return resolve(process.env.INIT_CWD ?? process.cwd(), values.dir);
}

const [command] = positionals;
if (command === "wait") {
  await wait();
} else if (command === "build") {
  await build(getDir());
} else if (command === "upload") {
  await upload(getDir());
} else if (command === "list") {
  await list(getDir());
} else {
  throw new Error("Expected the command wait, build, upload, or list");
}
