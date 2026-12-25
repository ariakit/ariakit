/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { join, resolve } from "node:path";
import { run } from "./run.ts";

const packagesDir = resolve(import.meta.dirname, "../../../packages");

interface PackageJson {
  name: string;
  version: string;
  private?: boolean;
  dependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

/** The packages of the workspace by their names. */
export function readPackages() {
  const names = fs.readdirSync(packagesDir);
  const packages = names.map((folder): [string, PackageJson] => {
    const path = join(packagesDir, folder, "package.json");
    const packageJson: PackageJson = JSON.parse(fs.readFileSync(path, "utf8"));
    return [packageJson.name, packageJson];
  });
  return new Map(packages);
}

/** The packages of the workspace in the list, and the ones that they need. */
function findPackages(names: string[]) {
  const packages = readPackages();
  const found = new Map<string, PackageJson>();
  const add = (name: string) => {
    const packageJson = packages.get(name);
    if (!packageJson) return;
    if (found.has(name)) return;
    found.set(name, packageJson);
    Object.keys(packageJson.dependencies ?? {}).forEach(add);
  };
  names.forEach(add);
  return found;
}

/**
 * Packs our packages as they would be on npm, and returns the archive of each.
 * It cleans up after the build, because the build changes the `package.json`
 * files.
 */
export async function packWorkspace(names: string[], dir: string) {
  const packages = findPackages(names);
  const getFilters = (names: string[]) =>
    names.flatMap((name) => ["--filter", name]);
  const all = getFilters([...packages.keys()]);
  // An earlier build can be older than the source, so this always builds. The
  // Tailwind package has its built files in the repository.
  const built = getFilters(
    Array.from(packages)
      .filter(([, { scripts }]) => scripts?.clean)
      .map(([name]) => name),
  );
  fs.mkdirSync(dir, { recursive: true });
  const pack = ["--recursive", "pack", "--pack-destination", dir];
  const cleanArgs = [...built, "run", "clean"];
  const cleanAtExit = () => {
    // Another Ctrl+C stops this command too, so it gets more than one try.
    for (let i = 0; i < 3; i++) {
      const { status } = spawnSync("pnpm", cleanArgs, { cwd: packagesDir });
      if (status === 0) return;
    }
    console.error("Run `pnpm clean` to restore the packages");
  };
  // Before the other listeners, because an error in one skips the next ones.
  process.prependOnceListener("exit", cleanAtExit);
  await run("pnpm", [...built, "run", "build"], packagesDir);
  await run("pnpm", [...all, ...pack], packagesDir);
  await run("pnpm", cleanArgs, packagesDir);
  process.off("exit", cleanAtExit);
  const archives = fs.readdirSync(dir);
  return Object.fromEntries(
    Array.from(packages.keys(), (name) => {
      const start = `${name.slice(1).replace("/", "-")}-`;
      // `ariakit-react-0.4.45.tgz`, and not `ariakit-react-utils-0.2.10.tgz`.
      const archive = archives.find(
        (file) =>
          file.startsWith(start) && /\d/.test(file.charAt(start.length)),
      );
      if (!archive) throw new Error(`There is no archive of ${name}`);
      return [name, join(dir, archive)];
    }),
  );
}
