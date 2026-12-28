// Writes one version of our files for the CLI:
//
//   pnpm -F app run cli-version --version 2027-01-14 --out .cli-version
//
// - `--previous <folder>` is the last saved version. It finds names that are
//   gone without a hint for the people who use them.
// - `--source <folder>` reads another checkout, such as an older commit. It
//   needs its packages installed.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { dirname, join, resolve } from "node:path";
import { manifestSchema } from "ariakit/protocol";
import { buildVersion } from "../../../app/src/lib/cli-version.ts";
import type { Version } from "../../../app/src/lib/cli-version.ts";
import { hasPlusExamples } from "../../../app/src/lib/plus-folder.ts";

const rootDir = resolve(import.meta.dirname, "../../..");

interface CLIVersionOptions {
  version: string;
  out: string;
  previous?: string;
  source?: string;
}

function git(dir: string, ...args: string[]) {
  return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim();
}

/** The commit that the checkout has now. */
export function getCommit(dir: string) {
  return git(dir, "rev-parse", "HEAD");
}

function readManifest(dir: string) {
  const text = fs.readFileSync(join(dir, "manifest.json"), "utf8");
  return manifestSchema.parse(JSON.parse(text));
}

/** Empties the folder, but only when it is a version. */
function clearVersion(dir: string) {
  if (!fs.existsSync(dir)) return;
  if (!fs.readdirSync(dir).length) return;
  try {
    readManifest(dir);
  } catch (cause) {
    // Another program can have a file with this name too.
    throw new Error(`${dir} has files that are not a version`, { cause });
  }
  const names = ["manifest.json", "files.json", "docs.json", "guides.json"];
  for (const name of [...names, "plus"]) {
    fs.rmSync(join(dir, name), { recursive: true, force: true });
  }
}

export function writeVersion(
  dir: string,
  { manifest, files, docs, plus, guides }: Version,
) {
  const write = (name: string, data: unknown) => {
    const path = join(dir, name);
    fs.mkdirSync(dirname(path), { recursive: true });
    fs.writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
  };
  write("files.json", files);
  write("docs.json", docs);
  write("guides.json", guides);
  for (const [name, plusFiles] of Object.entries(plus)) {
    write(`plus/${name}.json`, plusFiles);
  }
  // The last one, because it says that the version is complete.
  write("manifest.json", manifest);
}

export async function runCLIVersion({
  version,
  out,
  previous,
  source = rootDir,
}: CLIVersionOptions) {
  if (!/^\d{4}-\d{2}-\d{2}(?:-\d+)?$/.test(version)) {
    throw new Error("--version needs a date, such as 2027-01-14");
  }
  // It throws when a release would miss them.
  hasPlusExamples(join(source, "app/src"));
  const previousManifest = previous ? readManifest(previous) : undefined;
  const commit = getCommit(source);
  // Before the version, which can be in the checkout.
  const hasChanges = git(source, "status", "--porcelain") !== "";
  const result = await buildVersion({
    version,
    commit,
    source,
    previous: previousManifest,
  });
  clearVersion(out);
  writeVersion(out, result);

  const items = Object.values(result.manifest.items);
  const exampleCount = items.filter(({ type }) => type === "example").length;
  console.log(
    `Wrote version ${version} with ${exampleCount} examples and ${items.length - exampleCount} components to ${out}`,
  );
  if (hasChanges) {
    console.log(
      "The checkout has changes without a commit, so the version can have more than its commit.",
    );
  }
  if (!previousManifest) {
    console.log(
      "Without --previous, nothing checked for names that are gone since the last version.",
    );
  }
}
