import { cpSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../../../ariakit-scripts/src/cli-version-test/pages.ts";
import { run } from "../../../ariakit-scripts/src/cli-version-test/run.ts";
import { projectConfigSchema } from "../../src/protocol.ts";
import { getContext, rootPath } from "./context.ts";
import { readFile, readJson, writeFile, writeJson } from "./files.ts";
import { readVersion } from "./versions.ts";

export type ProjectKind = "vite" | "next";

interface PackageJson {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

export function readPackageJson(path: string): PackageJson {
  return JSON.parse(readFile(path, "package.json"));
}

/** The names of our components in a project. */
export function getComponents(path: string) {
  return projectConfigSchema.parse(readJson(path, "ariakit.json")).components;
}

export interface CreateProjectParams {
  kind: ProjectKind;
  path: string;
  /** False for a project without any npm package that our files need. */
  hasPackages?: boolean;
  /** More packages, such as the ones of another version of our files. */
  dependencies?: Record<string, string>;
  /** More packages for development, such as a formatter. */
  devDependencies?: Record<string, string>;
}

export interface Project {
  kind: ProjectKind;
  path: string;
}

/**
 * Makes a new project from the template of a framework and installs its
 * packages. Our packages always come from the workspace, also when a command
 * installs them later, because our files may need a change that npm does not
 * have.
 */
export async function createProject({
  kind,
  path,
  hasPackages = true,
  dependencies,
  devDependencies,
}: CreateProjectParams): Promise<Project> {
  const templates = join(rootPath, "packages/ariakit/fixtures/projects");
  cpSync(join(templates, kind), path, { recursive: true });
  const packageJson = readPackageJson(path);
  Object.assign(packageJson.dependencies, dependencies);
  if (hasPackages) {
    const { manifest } = readVersion("second");
    Object.assign(packageJson.dependencies, manifest.packages);
  }
  Object.assign(packageJson.devDependencies, devDependencies);
  writeJson(path, "package.json", packageJson);
  const { archives } = getContext();
  // JSON is YAML too.
  writeJson(path, "pnpm-workspace.yaml", {
    overrides: Object.fromEntries(
      Object.entries(archives).map(([name, file]) => [name, `file:${file}`]),
    ),
    // Our packages can be a minute old after a release.
    minimumReleaseAgeExclude: ["@ariakit/*", "clava"],
    strictDepBuilds: false,
    // Turbopack does not read files outside of the project.
    enableGlobalVirtualStore: false,
  });
  // Without it, lint reads the packages too.
  writeFile(path, ".gitignore", "node_modules\ndist\n.next\n");
  const install = () => run("pnpm", ["install"], path);
  // A request to npm can fail.
  await install().catch(install);
  return { kind, path };
}

/** Runs a script of a project, such as `build`. */
export function runScript({ path }: Project, ...args: string[]) {
  return run("pnpm", ["run", ...args], path);
}

/** Builds a project, with its type check, and serves the result. */
export async function serveProject(project: Project) {
  await runScript(project, "build");
  return startServer({ kind: project.kind, dir: project.path });
}
