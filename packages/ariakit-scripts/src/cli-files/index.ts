// Saves a version of our files for the CLI. A release runs these commands with
// `pnpm -F app run`, in this order:
//
// - `cli-files wait` waits until npm has our packages of this checkout.
// - `cli-files build --dir <folder>` builds the version of the commit, with the
//   id that it gets and with a check against the last saved version.
// - `cli-files upload --dir <folder>` saves its files. No program sees them
//   yet.
// - `cli-files list --dir <folder>` makes it the newest version for everybody.
// - `cli-files verify --version <id> --site <address>` waits until the live
//   server has it, or a version that took over.
//
// `build` prints a hash, and `build --hash <hash>` fails when the hash is
// another one. So a job can build the files again that another job tested,
// because nobody else can get them from a job.
//
// Each of them can run again after a failure. When `build` stopped while it
// wrote the files, delete the folder first. All but `wait` need the bucket:
//
// - `COMPONENT_FILES_ENDPOINT`, such as
//   https://<account>.r2.cloudflarestorage.com
// - `COMPONENT_FILES_ACCESS_KEY_ID` and `COMPONENT_FILES_SECRET_ACCESS_KEY`.
//   For `build`, a key that can only read is enough.
//
// The name of the bucket is the one of production in
// `app/cloudflare.config.ts`. `COMPONENT_FILES_BUCKET` is another one, and
// `NPM_REGISTRY` is another address for npm, for tests.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";
import cloudflareConfig from "../../../../app/cloudflare.config.ts";
import { readPackages } from "../cli-version-test/packages.ts";
import { createBucket } from "./bucket.ts";
import { getVersionHash, readVersionFolder } from "./folder.ts";
import {
  findVersionId,
  listVersion,
  readListedVersions,
  readPreviousManifest,
  uploadVersion,
} from "./save.ts";
import { waitForPackages } from "./wait-for-packages.ts";
import { waitForServer } from "./wait-for-server.ts";

const rootDir = resolve(import.meta.dirname, "../../../..");

function getEnvironmentVariable(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

function getBucketName() {
  const name = process.env.COMPONENT_FILES_BUCKET;
  if (name) return name;
  const context = { mode: "production", isPreview: false };
  const { env } = cloudflareConfig(context).worker;
  if ("COMPONENT_FILES" in env && env.COMPONENT_FILES?.name) {
    return env.COMPONENT_FILES.name;
  }
  throw new Error(
    "Production has no bucket yet. Add COMPONENT_FILES to app/cloudflare.config.ts.",
  );
}

function getBucket() {
  return createBucket({
    endpoint: getEnvironmentVariable("COMPONENT_FILES_ENDPOINT"),
    name: getBucketName(),
    accessKeyId: getEnvironmentVariable("COMPONENT_FILES_ACCESS_KEY_ID"),
    secretAccessKey: getEnvironmentVariable(
      "COMPONENT_FILES_SECRET_ACCESS_KEY",
    ),
  });
}

function git(...args: string[]) {
  const options = { cwd: rootDir, encoding: "utf8" } as const;
  return execFileSync("git", args, options).trim();
}

function getCommit() {
  const output = git("show", "--no-patch", "--format=%H %cI", "HEAD");
  const [commit, date] = output.split(" ");
  if (!commit || !date) throw new Error("Git returned no commit");
  return { commit, date: new Date(date) };
}

/** Gives a value to the next steps and jobs of a workflow. */
function writeOutput(name: string, value: string) {
  const output = process.env.GITHUB_OUTPUT;
  if (!output) return;
  fs.appendFileSync(output, `${name}=${value}\n`);
}

export async function wait() {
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

export async function build(dir: string, expectedHash?: string) {
  // A saved version never changes, so its files must be the ones of the commit.
  if (git("status", "--porcelain")) {
    throw new Error("The checkout has changes without a commit");
  }
  const bucket = getBucket();
  const commit = getCommit();
  const id = await findVersionId(bucket, commit);
  const previous = await readPreviousManifest(bucket, commit.commit);
  const args = ["cli-version", "--version", id, "--out", dir];
  using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "cli-files-"));
  if (previous) {
    const path = join(tempDir.path, "manifest.json");
    fs.writeFileSync(path, JSON.stringify(previous));
    args.push("--previous", tempDir.path);
  }
  const script = resolve(import.meta.dirname, "../index.ts");
  execFileSync(process.execPath, [script, ...args], { stdio: "inherit" });
  const hash = getVersionHash(readVersionFolder(dir));
  if (expectedHash !== undefined && hash !== expectedHash) {
    throw new Error(
      `These files are not the ones of the test: ${hash} is not ${expectedHash}`,
    );
  }
  console.log(`The hash of the files is ${hash}`);
  writeOutput("hash", hash);
}

export async function upload(dir: string) {
  const version = readVersionFolder(dir);
  await uploadVersion(getBucket(), version);
  console.log(`Saved the files of version ${version.id}`);
}

export async function list(dir: string) {
  const { id } = readVersionFolder(dir);
  await listVersion(getBucket(), id);
  console.log(`Version ${id} is in the list`);
  writeOutput("version", id);
}

export async function verify(id: string, site: string) {
  const bucket = getBucket();
  const readVersions = () => readListedVersions(bucket, id);
  // A wrong key or id stays wrong, so it fails before the first try.
  await readVersions();
  const live = await waitForServer(readVersions, {
    site,
    timeout: 10 * 60 * 1000,
    interval: 15 * 1000,
  });
  console.log(`${site} has version ${live.id}`);
  if (live.id === id) return;
  console.log(`It took over from version ${id}, so nothing is wrong`);
}
