import { resolve } from "node:path";
import { getPackagePaths, quote } from "./next-steps.ts";
import { findProject, readProject } from "./project.ts";
import type { Project } from "./project.ts";
import type { Result } from "./protocol.ts";

/** What a command knows that also works without a project. */
export interface OptionalProject {
  project?: Project;
  /**
   * The projects of a monorepo when the command runs at its root, as paths for
   * `--cwd`.
   */
  packages?: string[];
}

/**
 * Finds the project of a command that only reads. Without one, it shows the
 * newest version. But when a person names a folder with `--cwd`, there must be
 * a project in it.
 */
export function findOptionalProject(cwd?: string): Result<OptionalProject> {
  const found = findProject(resolve(cwd ?? "."));
  if (!found.ok) {
    return cwd == null ? { ok: true, value: {} } : found;
  }
  const project = readProject(found.value);
  if (project.ok) return { ok: true, value: { project: project.value } };
  if (cwd != null) return project;
  if (project.code !== "PROJECT") return project;
  if (!project.data.packages) return project;
  const packages = getPackagePaths(project.data.packages, ".");
  return { ok: true, value: { packages } };
}

/** Says how to see the version of a project, at the root of a monorepo. */
export function getPackagesText({ packages }: OptionalProject) {
  if (!packages?.length) return;
  return `For the version of a project, use --cwd: ${packages.map(quote).join(", ")}`;
}
