// Proves that a version of our files works in a new project of Vite and of
// Next.js, with all examples and components in it, and that each set of
// components works too:
//
//   pnpm -F app run cli-version-test --dir .cli-version --packages workspace
//
// - `--packages workspace` takes our packages from this checkout, and
//   `--packages npm` the released ones.
// - `--keep` keeps the projects, and prints where they are.
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { joinModels, modelSchema } from "ariakit/compose/model";
import { manifestSchema, versionFilesSchema } from "ariakit/protocol";
import type { WholeFiles } from "../../../../app/src/lib/cli-version.ts";
import { packWorkspace } from "./packages.ts";
import { checkPages } from "./pages.ts";
import { createProject, getExamples } from "./projects.ts";
import type {
  Project,
  ProjectKind,
  ProjectLayout,
  TestVersion,
} from "./projects.ts";
import { CommandError, run } from "./run.ts";
import { checkSetEdits } from "./set-edits.ts";
import { checkSetRecipes } from "./set-recipes.ts";
import { checkSetStyles } from "./set-styles.ts";
import { checkSetTypes } from "./set-types.ts";
import {
  composeSets,
  findCircles,
  findIncompleteComponents,
  findLostEdits,
} from "./sets.ts";
import { getUnknownUtilities } from "./utilities.ts";

/** One problem in our source can be in many sets of components. */
const MAX_LINES = 20;

interface CLIVersionTestOptions {
  dir: string;
  packages: "workspace" | "npm";
  keep?: boolean;
}

function readVersion(dir: string): TestVersion {
  const read = (path: string) =>
    JSON.parse(fs.readFileSync(join(dir, path), "utf8"));
  const manifest = manifestSchema.parse(read("manifest.json"));
  const plusFiles = fs.globSync("plus/**/*.json", { cwd: dir });
  const files = Object.assign(read("files.json"), ...plusFiles.map(read));
  const free = modelSchema.parse(read("model.json"));
  const model = manifest.models.plus
    ? joinModels(free, modelSchema.parse(read("plus-model.json")))
    : free;
  // The build of this checkout wrote it.
  const whole: WholeFiles = read("whole.json");
  return { manifest, files: versionFilesSchema.parse(files), model, whole };
}

/** Runs one check and prints its problems. Returns whether it has none. */
async function check(name: string, getProblems: () => Promise<string[]>) {
  const problems = await getProblems().catch((error: unknown) => {
    if (error instanceof CommandError) return [error.message];
    throw error;
  });
  const seconds = Math.round(performance.now() / 1000);
  const result = problems.length ? "FAILED" : "ok";
  const lines = problems.slice(0, MAX_LINES);
  if (lines.length < problems.length) {
    lines.push(`${problems.length - lines.length} more problems`);
  }
  console.log([`${seconds} s: ${name}: ${result}`, ...lines].join("\n"));
  return !problems.length;
}

/** Checks the output of a tool of a project, which fails with its problems. */
function checkTool({ name, dir }: Project, ...args: string[]) {
  return check(`${args.join(" ")} (${name})`, async () => {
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

async function checkVite(project: Project, { files, whole }: TestVersion) {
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
  const hasUtilities = await check(`utilities (${project.name})`, async () =>
    getUnknownUtilities({ ...files, ...whole.texts }, readStyles(project.dir)),
  );
  return { isBuilt, isRight: hasUtilities && results.every(Boolean) };
}

/** Checks the files of each set of components, such as only a button. */
async function checkSets(project: Project, version: TestVersion) {
  const sets = composeSets(version.model);
  const { main, pairs, edited } = sets;
  const count = main.length + pairs.length;
  const total = count + edited.length;
  const checkCode = async () => [
    await check(`import circles in ${total} sets`, async () =>
      findCircles(sets),
    ),
    await check(`complete components in ${total} sets`, async () =>
      findIncompleteComponents(version.model, sets),
    ),
    await check(`edited code in ${edited.length} sets`, async () =>
      findLostEdits(sets),
    ),
    await check(`style recipes in ${total} sets`, () =>
      checkSetRecipes(project, version, sets),
    ),
    await check(`styles in ${main.length} sets`, () =>
      checkSetStyles(project, version, main),
    ),
    await check("edits of a person", () => checkSetEdits(version, sets)),
  ];
  // TypeScript runs in processes of its own.
  const results = await Promise.all([
    check(`types in ${count} sets`, () =>
      checkSetTypes(project, version, sets),
    ),
    checkCode(),
  ]);
  return results.flat().every(Boolean);
}

export async function runCLIVersionTest({
  dir,
  packages,
  keep,
}: CLIVersionTestOptions) {
  const version = readVersion(dir);
  const root = fs.mkdtempSync(join(os.tmpdir(), "ariakit-version-"));
  process.on("exit", () => {
    if (keep) return console.log(`The projects are in ${root}`);
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  });
  // Without this listener, Ctrl+C would skip the listeners of `exit`, which
  // clean up. The commands get the signal too.
  process.on("SIGINT", () => process.exit(130));

  const packageNames = Object.keys(version.manifest.packages);
  const archives =
    packages === "workspace"
      ? await packWorkspace(packageNames, join(root, "archives"))
      : {};
  const createProjectOf = (kind: ProjectKind, layout?: ProjectLayout) =>
    createProject({ kind, layout, root, version, archives });
  const vite = await createProjectOf("vite");
  const next = await createProjectOf("next");
  // The files as they are in the repository.
  const whole = await createProjectOf("vite", "whole");
  // One after the other, because an install that still runs when the other one
  // fails would write into the folder again after the cleanup.
  for (const { dir } of [vite, next, whole]) {
    const install = () => run("pnpm", ["install"], dir);
    // A request to npm can fail.
    await install().catch(install);
  }

  const [isViteRight, wholeResult, isNextBuilt, isNextRight] =
    await Promise.all([
      checkVite(vite, version).then(({ isRight }) => isRight),
      checkVite(whole, version),
      // It also checks the types.
      checkTool(next, "next", "build"),
      checkTool(
        next,
        "eslint",
        "--max-warnings=0",
        // The rule asks for the image component of Next.js, and our examples are
        // for all frameworks.
        "--rule=@next/next/no-img-element: off",
        // Our props are an interface also when they add nothing of their own.
        '--rule=@typescript-eslint/no-empty-object-type: [error, { allowInterfaces: "with-single-extends" }]',
      ),
    ]);
  const names = getExamples(version.manifest).map(([name]) => name);
  // The composed files must also give the same pages as the whole ones.
  const hasPages =
    wholeResult.isBuilt &&
    isNextBuilt &&
    (await check(`${names.length} pages (${whole.name} and ${next.name})`, () =>
      checkPages(whole, next, names),
    ));
  // After the pages, because it uses all processors, and a slow page fails.
  const hasSets = await checkSets(vite, version);
  const results = [
    isViteRight,
    wholeResult.isRight,
    isNextRight,
    hasPages,
    hasSets,
  ];
  if (!results.every(Boolean)) {
    process.exitCode = 1;
  }
}
