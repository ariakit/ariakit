import type { Project } from "./project.ts";
import type { FileInfo, InstallCommand, Result } from "./protocol.ts";

// Without this, pnpm and Yarn 1 refuse to change the root of a workspace.
const rootOption = "--ignore-workspace-root-check";

type InstallProject = Pick<
  Project,
  "packageManager" | "hasYarn1" | "dependencies" | "devPackages"
>;

function getAddCommands({ packageManager, hasYarn1 }: InstallProject) {
  if (packageManager === "npm") {
    return { normal: "npm install", dev: "npm install --save-dev" };
  }
  const normal = `${packageManager} add`;
  if (packageManager === "pnpm") {
    return {
      normal: `${normal} ${rootOption}`,
      dev: `${normal} ${rootOption} --save-dev`,
    };
  }
  // The later versions of Yarn do not know the option.
  if (packageManager === "yarn" && hasYarn1) {
    return {
      normal: `${normal} ${rootOption}`,
      dev: `${normal} ${rootOption} --dev`,
    };
  }
  return { normal, dev: `${normal} --dev` };
}

// Nothing in these means something else in a shell, not even in quotes.
const namePattern = /^(?:@[a-z0-9~][\w.~-]*\/)?[a-z0-9~][\w.~-]*$/;
const rangePattern = /^[\^~<>=]*\d[\w.+-]*$/;

/** `>=6` would allow each later version, and `package.json` keeps the range. */
function getInstallRange(range: string) {
  return range.replace(/^>=\s*/, "^");
}

export interface GetInstallCommandParams {
  project: InstallProject;
  /** Its files say which packages the code needs. */
  manifest: { files: Record<string, Pick<FileInfo, "packages">> };
  /** From the npm name to the range that the project needs. */
  packages: Record<string, string>;
}

/**
 * A package that the project has stays where it is. Without that, a package
 * that no code needs is for the types or for the build, such as a Tailwind CSS
 * that only the root of a monorepo has.
 */
function isDevPackage(
  name: string,
  { project, manifest }: Omit<GetInstallCommandParams, "packages">,
) {
  if (Object.hasOwn(project.dependencies, name)) {
    return project.devPackages.includes(name);
  }
  const files = Object.values(manifest.files);
  return !files.some(({ packages }) => packages?.includes(name));
}

/**
 * The commands that install these packages, or null when there are none. A
 * person copies them, and `add` runs them, so each part of them is checked.
 */
export function getInstallCommand({
  project,
  manifest,
  packages,
}: GetInstallCommandParams): Result<InstallCommand | null> {
  const normal: string[] = [];
  const dev: string[] = [];
  for (const name of Object.keys(packages).sort()) {
    const range = getInstallRange(packages[name] ?? "");
    if (!namePattern.test(name) || !rangePattern.test(range)) {
      const message = `The server sent a wrong package: ${name}@${range}.`;
      return { ok: false, code: "SERVER", message };
    }
    // Without quotes, Windows removes the `^`.
    const type = isDevPackage(name, { project, manifest }) ? dev : normal;
    type.push(`"${name}@${range}"`);
  }
  const manager = project.packageManager;
  const commands = getAddCommands(project);
  const result: string[] = [];
  if (normal.length) {
    result.push([commands.normal, ...normal].join(" "));
  }
  if (dev.length) {
    result.push([commands.dev, ...dev].join(" "));
  }
  const value = result.length ? { manager, commands: result } : null;
  return { ok: true, value };
}
