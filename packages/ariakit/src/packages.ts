import { join } from "node:path";
import lt from "semver/functions/lt.js";
import satisfies from "semver/functions/satisfies.js";
import valid from "semver/functions/valid.js";
import intersects from "semver/ranges/intersects.js";
import minVersion from "semver/ranges/min-version.js";
import validRange from "semver/ranges/valid.js";
import { z } from "zod";
import type { Failure } from "./api.ts";
import { getRepositoryFolders, readTextFile } from "./files.ts";
import { findMonorepoPackages } from "./project.ts";
import type { Project } from "./project.ts";
import type { ErrorData, Manifest, Result } from "./protocol.ts";

/** The packages that a project must have itself, with their names in a text. */
const requirementNames: Record<string, string> = {
  react: "React",
  tailwindcss: "Tailwind CSS",
};

/** For a check before the server says which versions our files need. */
export const anyRequirements: Manifest["requires"] = {
  react: "*",
  tailwindcss: "*",
};

const TAILWIND_UPGRADE_GUIDE = "https://tailwindcss.com/docs/upgrade-guide";
const TAILWIND_GUIDES = "https://tailwindcss.com/docs/installation";

const tailwindGuides: Record<Project["framework"], string> = {
  next: `${TAILWIND_GUIDES}/framework-guides/nextjs`,
  vite: `${TAILWIND_GUIDES}/using-vite`,
  astro: `${TAILWIND_GUIDES}/framework-guides/astro`,
  "react-router": `${TAILWIND_GUIDES}/framework-guides/react-router`,
  "tanstack-start": `${TAILWIND_GUIDES}/framework-guides/tanstack-start`,
  other: TAILWIND_GUIDES,
};

const versionSchema = z.object({ version: z.string() });

/** Undefined for a broken file, such as after an install that stopped. */
function getVersion(text: string) {
  try {
    return versionSchema.parse(JSON.parse(text)).version;
  } catch {
    return;
  }
}

/**
 * The version of an installed package. It can be in a folder around the project
 * too, because a monorepo has most packages at its root.
 */
export function getInstalledVersion(project: string, name: string) {
  for (const folder of getRepositoryFolders(project)) {
    const path = join(folder, "node_modules", name, "package.json");
    const text = readTextFile(path);
    if (text != null) return getVersion(text);
  }
  return;
}

/**
 * A failure when the server sent a range that nobody can read, or that no
 * version fits. The functions below throw for such a range, and the person did
 * nothing wrong.
 */
export function checkRanges({
  packages,
  requires,
}: Pick<Manifest, "packages" | "requires">): Failure | undefined {
  const ranges = [...Object.entries(requires), ...Object.entries(packages)];
  const wrong = ranges.find(
    ([, range]) => !validRange(range) || !minVersion(range),
  );
  if (!wrong) return;
  const message = `The server sent a wrong package: ${wrong.join("@")}.`;
  return { ok: false, code: "SERVER", message };
}

/** The lowest version of a range. A version before a release counts as it. */
function getLowestVersion(range: string) {
  const lowest = minVersion(range);
  if (!lowest) throw new Error(`The range ${range} has no version`);
  if (lowest.prerelease.length) return lowest.version;
  return `${lowest.version}-0`;
}

/**
 * Whether the package fits the range. A newer version than the range is no
 * problem here: the project chose it, and nobody can go back for our files.
 */
export function getPackageState(
  { path, dependencies }: Pick<Project, "path" | "dependencies">,
  name: string,
  range: string,
): "missing" | "too-old" | "ok" {
  const options = { includePrerelease: true };
  const lowest = getLowestVersion(range);
  const installed = getInstalledVersion(path, name);
  const declared = Object.hasOwn(dependencies, name) && dependencies[name];
  // `workspace:*`, `catalog:`, and `latest` say nothing about the version.
  const isRange = declared && validRange(declared);
  if (installed && valid(installed)) {
    if (!lt(installed, lowest)) return "ok";
    if (!isRange) return "too-old";
    // Else the next install brings another version, such as after `git pull`.
    if (satisfies(installed, declared, options)) return "too-old";
  }
  if (!declared) return "missing";
  if (!isRange) return "ok";
  return intersects(declared, `>=${lowest}`, options) ? "ok" : "too-old";
}

export interface PackageProblems {
  missing: Record<string, string>;
  tooOld: Record<string, string>;
}

/**
 * Compares the packages that our files need with the ones of the project. A
 * package that only another package brought is missing too, because it can go
 * away with that one.
 */
export function comparePackages(
  project: Pick<Project, "path" | "dependencies">,
  packages: Record<string, string>,
) {
  const result: PackageProblems = { missing: {}, tooOld: {} };
  for (const [name, range] of Object.entries(packages)) {
    if (!Object.hasOwn(project.dependencies, name)) {
      result.missing[name] = range;
      continue;
    }
    if (getPackageState(project, name, range) !== "too-old") continue;
    result.tooOld[name] = range;
  }
  return result;
}

function getName(name: string) {
  return requirementNames[name] ?? name;
}

/** The failure of a project that does not have these packages. */
export function getMissingFailure(
  { path, framework }: Pick<Project, "path" | "framework">,
  missing: string[],
) {
  const message = `This project has no ${missing.map(getName).join(" and no ")}.`;
  const data: ErrorData["REQUIREMENT"] = { missing };
  if (missing.includes("tailwindcss")) {
    data.url = tailwindGuides[framework];
    // The root often has the packages of all others, and no app of its own.
    const packages = findMonorepoPackages(path, "tailwindcss").filter(
      ({ name }) => name !== ".",
    );
    if (packages.length) {
      data.packages = packages.map(({ path }) => path);
    }
  }
  return { ok: false, code: "REQUIREMENT", message, data } as const;
}

/**
 * Checks what a project must have itself before the first `add`, and that it is
 * not too old. The value has what is too old, for the packages of a plan. Only
 * an old React and an older major version of Tailwind CSS are errors, because a
 * new package is not enough for them.
 */
export function checkRequirements(
  project: Project,
  requires: Manifest["requires"],
): Result<Record<string, string>> {
  const missing: string[] = [];
  const tooOld: Record<string, string> = {};
  for (const [name, range] of Object.entries(requires)) {
    const state = getPackageState(project, name, range);
    if (state === "missing") {
      missing.push(name);
    }
    if (state === "too-old") {
      tooOld[name] = range;
    }
  }
  // With `ariakit.json`, our files are there and work. Another package of the
  // monorepo can bring what is missing here.
  if (missing.length && !project.config) {
    return getMissingFailure(project, missing);
  }
  const { react, tailwindcss } = tooOld;
  if (react) {
    const message = `The React of this project is too old. Our files need ${react}.`;
    const data = { missing: ["react"] };
    return { ok: false, code: "REQUIREMENT", message, data };
  }
  if (tailwindcss) {
    const major = `${minVersion(tailwindcss)?.major}`;
    if (getPackageState(project, "tailwindcss", major) === "too-old") {
      const message = `The Tailwind CSS of this project is too old. Our files need ${tailwindcss}.`;
      const data = { missing: ["tailwindcss"], url: TAILWIND_UPGRADE_GUIDE };
      return { ok: false, code: "REQUIREMENT", message, data };
    }
  }
  return { ok: true, value: tooOld };
}
