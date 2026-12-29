import { existsSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { z } from "zod";
import { CONFIG_FILE, parseConfig } from "./config.ts";
import {
  findPackageFolder,
  getFolders,
  getRepositoryFolders,
  getSourceFolders,
  lockFiles,
  readTextFile,
} from "./files.ts";
import type {
  Client,
  DEFAULT_COMPONENTS,
  InstallCommand,
  ProjectConfig,
  Result,
} from "./protocol.ts";

export type Framework = keyof typeof DEFAULT_COMPONENTS;

type PackageManager = InstallCommand["manager"];

export interface Project {
  /** Absolute. */
  path: string;
  framework: Framework;
  /**
   * From the npm name to the range in `package.json`, of each type. The keys
   * are the `packages` of `placeFiles`.
   */
  dependencies: Record<string, string>;
  /** The names that are only in `devDependencies`. */
  devPackages: string[];
  packageManager: PackageManager;
  /** Yarn 1 needs another command than the later versions. */
  hasYarn1: boolean;
  /** Null before the first `add`. */
  config: ProjectConfig | null;
  /**
   * The text that `config` comes from. A plan needs it as the old text, because
   * a person can save an edit while the program waits for the server.
   */
  configText: string | null;
}

const dependenciesSchema = z.record(z.string(), z.string()).optional();

const packageManagerSchema = z.enum(["npm", "pnpm", "yarn", "bun"]);

const packageJsonSchema = z.object({
  imports: z.record(z.string(), z.unknown()).optional().catch(undefined),
  dependencies: dependenciesSchema,
  devDependencies: dependenciesSchema,
  optionalDependencies: dependenciesSchema,
  peerDependencies: dependenciesSchema,
  packageManager: z.string().optional(),
  devEngines: z
    .object({
      packageManager: z
        .object({ name: z.string() })
        .optional()
        .catch(undefined),
    })
    .optional()
    .catch(undefined),
  workspaces: z.unknown().optional(),
});

type PackageJson = z.infer<typeof packageJsonSchema>;

/** The packages that say which framework a project has, the first one wins. */
const frameworkPackages: [name: string, framework: Framework][] = [
  ["next", "next"],
  ["astro", "astro"],
  ["@tanstack/react-start", "tanstack-start"],
  ["@react-router/dev", "react-router"],
  ["vite", "vite"],
];

/** How deep the packages of a monorepo can be, such as `apps/web/site`. */
const MAX_PACKAGE_DEPTH = 4;

/** Undefined without a file, and null when nobody can read it. */
export function readPackageJson(
  folder: string,
): PackageJson | null | undefined {
  const text = readTextFile(join(folder, "package.json"));
  if (text == null) return;
  try {
    return packageJsonSchema.parse(JSON.parse(text.replace(/^\uFEFF/, "")));
  } catch {
    return null;
  }
}

function getDependencies(packageJson: PackageJson) {
  return {
    ...packageJson.peerDependencies,
    ...packageJson.devDependencies,
    ...packageJson.dependencies,
    // npm and pnpm also prefer these to `dependencies`.
    ...packageJson.optionalDependencies,
  };
}

/** Without a `package.json` that anybody can read, a project has none. */
export function readDependencies(project: string) {
  const packageJson = readPackageJson(project);
  return packageJson ? getDependencies(packageJson) : {};
}

function getFramework(dependencies: Record<string, string>) {
  const [, framework = "other"] =
    frameworkPackages.find(([name]) => Object.hasOwn(dependencies, name)) ?? [];
  return framework;
}

/**
 * The package manager of a project. `npx` always says that it is npm, so the
 * environment does not help.
 */
function getPackageManager(project: string): PackageManager {
  const folders = getRepositoryFolders(project);
  for (const folder of folders) {
    const packageJson = readPackageJson(folder);
    const name =
      packageJson?.packageManager?.split("@")[0] ??
      packageJson?.devEngines?.packageManager?.name;
    const manager = packageManagerSchema.safeParse(name);
    if (manager.success) return manager.data;
  }
  for (const folder of folders) {
    for (const [file, manager] of Object.entries(lockFiles)) {
      if (existsSync(join(folder, file))) return manager;
    }
  }
  return "npm";
}

function getHasYarn1(project: string) {
  const folders = getRepositoryFolders(project);
  for (const folder of folders) {
    const { packageManager } = readPackageJson(folder) ?? {};
    if (!packageManager?.startsWith("yarn@")) continue;
    return packageManager.startsWith("yarn@1.");
  }
  for (const folder of folders) {
    const text = readTextFile(join(folder, "yarn.lock"));
    if (text != null) return text.includes("# yarn lockfile v1");
  }
  return false;
}

/** Whether the package in a folder has React, and also `name`. */
function hasReact(folder: string, name: string) {
  try {
    const dependencies = getDependencies(readPackageJson(folder) ?? {});
    const names = ["react", name];
    return names.every((name) => Object.hasOwn(dependencies, name));
  } catch {
    // Nobody can open the folder, such as the data of a database.
    return false;
  }
}

/**
 * The packages in a folder that have React, and also `name`, as paths from the
 * folder.
 */
function findReactPackages(root: string, name = "react") {
  const packages: string[] = [];
  const visit = (folder: string, depth: number) => {
    for (const folderName of getSourceFolders(folder)) {
      const path = join(folder, folderName);
      if (hasReact(path, name)) {
        packages.push(relative(root, path).split(sep).join("/"));
      }
      if (depth < MAX_PACKAGE_DEPTH) {
        visit(path, depth + 1);
      }
    }
  };
  visit(root, 1);
  return packages;
}

/** Not each `pnpm-workspace.yaml` has packages: pnpm keeps settings there. */
function hasPackages(project: string, { workspaces }: PackageJson) {
  if (workspaces) return true;
  const text = readTextFile(join(project, "pnpm-workspace.yaml"));
  return !!text && /^packages\s*:/m.test(text);
}

interface MonorepoPackage {
  /** The path from the root of the monorepo, such as `apps/web` or `.`. */
  name: string;
  /** The path from the project, such as `../../apps/web`. */
  path: string;
}

/**
 * The packages around a project in its monorepo that have React and `name`,
 * also the root. Empty for a project that is in no monorepo.
 */
export function findMonorepoPackages(project: string, name: string) {
  const root = getRepositoryFolders(project).find((folder) =>
    hasPackages(folder, readPackageJson(folder) ?? {}),
  );
  if (!root) return [];
  const names = findReactPackages(root, name);
  if (hasReact(root, name)) {
    names.unshift(".");
  }
  return names.map((name): MonorepoPackage => {
    const path = relative(project, join(root, name));
    return { name, path: path.split(sep).join("/") };
  });
}

/**
 * The project of a folder: the closest one around it with a `package.json`.
 * Only the commands call this. The MCP server gets the folder of the project.
 */
export function findProject(folder: string): Result<string> {
  if (!existsSync(folder)) {
    const message = `There is no folder ${folder}.`;
    return { ok: false, code: "PROJECT", message, data: {} };
  }
  const project = findPackageFolder(getFolders(folder));
  if (project) return { ok: true, value: project };
  const message = `There is no package.json in ${folder} or in a folder around it.`;
  return { ok: false, code: "PROJECT", message, data: {} };
}

/**
 * Reads what the program must know about a project before it adds files. A
 * person can start a command at the root of a monorepo by mistake. With
 * `ariakit.json`, it is no mistake. An agent chose the folder, so there is no
 * check of it for `mcp`.
 */
export function readProject(
  project: string,
  client: Client = "cli",
): Result<Project> {
  if (!isAbsolute(project)) {
    throw new Error(`Expected an absolute path, but got ${project}`);
  }
  const packageJson = readPackageJson(project);
  if (packageJson === undefined) {
    const message = `There is no package.json in ${project}.`;
    return { ok: false, code: "PROJECT", message, data: {} };
  }
  if (packageJson === null) {
    const message = `The package.json in ${project} is broken.`;
    return { ok: false, code: "PROJECT", message, data: {} };
  }
  const configText = readTextFile(join(project, CONFIG_FILE));
  const config = parseConfig(configText);
  if (!config.ok) return config;
  const dependencies = getDependencies(packageJson);
  if (
    client === "cli" &&
    !config.value &&
    !Object.hasOwn(dependencies, "react") &&
    hasPackages(project, packageJson)
  ) {
    const message = `${project} is the root of a monorepo, and it has no React.`;
    const packages = findReactPackages(project);
    return { ok: false, code: "PROJECT", message, data: { packages } };
  }
  const { devDependencies = {}, optionalDependencies } = packageJson;
  const usedPackages = { ...packageJson.dependencies, ...optionalDependencies };
  return {
    ok: true,
    value: {
      path: project,
      framework: getFramework(dependencies),
      dependencies,
      devPackages: Object.keys(devDependencies).filter(
        (name) => !Object.hasOwn(usedPackages, name),
      ),
      packageManager: getPackageManager(project),
      hasYarn1: getHasYarn1(project),
      config: config.value,
      configText,
    },
  };
}
