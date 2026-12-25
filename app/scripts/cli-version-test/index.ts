/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Proves that a version of our files works in a new project of Vite and of
// Next.js, with all examples and components in it:
//
//   pnpm -F app run cli-version-test --dir .cli-version --packages workspace
//
// - `--packages workspace` takes our packages from this checkout, and
//   `--packages npm` the released ones.
// - `--keep` keeps the projects, and prints where they are.
import fs from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { manifestSchema, versionFilesSchema } from "ariakit/protocol";
import { packWorkspace } from "./packages.ts";
import { checkPages } from "./pages.ts";
import { createProject, getExamples } from "./projects.ts";
import type { Project, ProjectKind, TestVersion } from "./projects.ts";
import { CommandError, run } from "./run.ts";
import { getUnknownUtilities } from "./utilities.ts";

function getOptions() {
  const { values } = parseArgs({
    options: {
      dir: { type: "string" },
      packages: { type: "string" },
      keep: { type: "boolean", default: false },
    },
  });
  const { dir, packages, keep } = values;
  if (!dir) throw new Error("--dir needs the folder of a version");
  if (packages !== "workspace" && packages !== "npm") {
    throw new Error("--packages needs workspace or npm");
  }
  // pnpm runs this in the folder of the app, and the person can be elsewhere.
  return {
    dir: resolve(process.env.INIT_CWD ?? process.cwd(), dir),
    packages,
    keep,
  };
}

function readVersion(dir: string): TestVersion {
  const read = (path: string) =>
    JSON.parse(fs.readFileSync(join(dir, path), "utf8"));
  const manifest = manifestSchema.parse(read("manifest.json"));
  const plus = Object.entries(manifest.items).filter(([, item]) => item.plus);
  const files = Object.assign(
    read("files.json"),
    ...plus.map(([name]) => read(`plus/${name}.json`)),
  );
  return { manifest, files: versionFilesSchema.parse(files) };
}

/** Runs one check and prints its problems. Returns whether it has none. */
async function check(name: string, getProblems: () => Promise<string[]>) {
  const problems = await getProblems().catch((error: unknown) => {
    if (error instanceof CommandError) return [error.message];
    throw error;
  });
  const seconds = Math.round(performance.now() / 1000);
  const result = problems.length ? "FAILED" : "ok";
  console.log([`${seconds} s: ${name}: ${result}`, ...problems].join("\n"));
  return !problems.length;
}

/** Checks the output of a tool of a project, which fails with its problems. */
function checkTool({ kind, dir }: Project, ...args: string[]) {
  return check(`${args.join(" ")} (${kind})`, async () => {
    await run("pnpm", ["exec", ...args], dir);
    return [];
  });
}

function readStyles(dir: string) {
  const assets = join(dir, "dist/assets");
  const names = fs.readdirSync(assets).filter((name) => name.endsWith(".css"));
  return names
    .map((name) => fs.readFileSync(join(assets, name), "utf8"))
    .join("\n");
}

async function checkVite(project: Project, files: Record<string, string>) {
  const results = await Promise.all([
    checkTool(project, "vite", "build"),
    checkTool(project, "tsc", "-b"),
    // The rule is about reloads in development: a file with a component that
    // also exports other things reloads the page. Our files do this on purpose,
    // and the template only warns.
    checkTool(
      project,
      "oxlint",
      "--deny-warnings",
      "--allow=react/only-export-components",
    ),
  ]);
  const [isBuilt] = results;
  if (!isBuilt) return { isBuilt, isRight: false };
  const hasUtilities = await check("utilities (vite)", async () =>
    getUnknownUtilities(files, readStyles(project.dir)),
  );
  return { isBuilt, isRight: hasUtilities && results.every(Boolean) };
}

const { dir, packages, keep } = getOptions();
const version = readVersion(dir);
const root = fs.mkdtempSync(join(os.tmpdir(), "ariakit-version-"));
process.on("exit", () => {
  if (keep) return console.log(`The projects are in ${root}`);
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
});
// Without this listener, Ctrl+C would skip the listeners of `exit`, which clean
// up. The commands get the signal too.
process.on("SIGINT", () => process.exit(130));

const packageNames = Object.keys(version.manifest.packages);
const archives =
  packages === "workspace"
    ? await packWorkspace(packageNames, join(root, "archives"))
    : {};
const createProjectOf = (kind: ProjectKind) =>
  createProject({ kind, dir: join(root, kind), version, archives });
const vite = createProjectOf("vite");
const next = createProjectOf("next");
// One after the other, because an install that still runs when the other one
// fails would write into the folder again after the cleanup.
for (const { dir } of [vite, next]) {
  const install = () => run("pnpm", ["install"], dir);
  // A request to npm can fail.
  await install().catch(install);
}

const [{ isBuilt, isRight }, isNextBuilt, isNextRight] = await Promise.all([
  checkVite(vite, version.files),
  // It also checks the types.
  checkTool(next, "next", "build"),
  // The rule asks for the image component of Next.js, and our examples are for
  // all frameworks.
  checkTool(
    next,
    "eslint",
    "--max-warnings=0",
    "--rule=@next/next/no-img-element: off",
  ),
]);
const names = getExamples(version.manifest).map(([name]) => name);
const hasPages =
  isBuilt &&
  isNextBuilt &&
  (await check(`${names.length} pages (vite and next)`, () =>
    checkPages(vite, next, names),
  ));
if (!isRight || !isNextRight || !hasPages) {
  process.exitCode = 1;
}
