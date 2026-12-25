// Reads which file an import such as `#ui/button` or `@/ui/button` means, for
// the ones that the settings of a project explain.
import { posix } from "node:path";
import { readPackageJson } from "./project.ts";
import { readPaths } from "./tsconfig.ts";

export interface ImportMapping {
  /** An import, such as `#button`, or many of them, such as `@/*`. */
  name: string;
  /**
   * Its places from the project folder, with the same `*`. Null for a place
   * that is not in the project, such as a package.
   */
  targets: (string | null)[];
}

/** All paths in the value of an import, which can have conditions. */
function getTargets(value: unknown): ImportMapping["targets"] {
  if (typeof value === "string") {
    // Another text is the name of a package.
    return [value.startsWith("./") ? posix.normalize(value) : null];
  }
  if (typeof value !== "object" || !value) return [];
  return Object.values(value).flatMap(getTargets);
}

/** The `imports` in `package.json`, and the `paths` in `tsconfig.json`. */
export function readImportMappings(project: string): ImportMapping[] {
  const { imports = {} } = readPackageJson(project) ?? {};
  const mappings = Object.entries(imports).map(([name, value]) => ({
    name,
    targets: getTargets(value),
  }));
  return [...mappings, ...readPaths(project)];
}
