import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { isRecord } from "./ci.ts";

const execFileAsync = promisify(execFile);

export interface BetaOptions {
  /** The folder of the package. */
  dir: string;
  /** The address of npm, without a slash at the end. */
  registry: string;
}

function readPackage(dir: string) {
  const text = readFileSync(join(dir, "package.json"), "utf8");
  const packageJson: unknown = JSON.parse(text);
  if (isRecord(packageJson)) {
    const { name, version, private: isPrivate } = packageJson;
    if (typeof name === "string" && typeof version === "string") {
      return { name, version, isPrivate: isPrivate === true };
    }
  }
  throw new Error(`The package in ${dir} has no name or no version`);
}

/**
 * Whether the package has a beta that npm does not have yet. npm can need some
 * minutes to show a new version, so this can be true for one that is there.
 */
export async function hasNewBeta({ dir, registry }: BetaOptions) {
  const { name, version, isPrivate } = readPackage(dir);
  if (isPrivate) return false;
  // Changesets releases the stable versions.
  if (!version.includes("-beta.")) return false;
  const response = await fetch(`${registry}/${name}/${version}`);
  if (response.ok) return false;
  if (response.status === 404) return true;
  throw new Error(`npm answered ${response.status} for ${name}@${version}`);
}

/** pnpm prints its error as JSON on stdout. */
function getPublishError(error: unknown) {
  if (!isRecord(error)) return;
  try {
    const output: unknown = JSON.parse(String(error.stdout));
    if (!isRecord(output)) return;
    if (!isRecord(output.error)) return;
    return String(output.error.message);
  } catch {
    return;
  }
}

/**
 * Publishes a new beta with the tag `beta`. Changesets would give it the tag
 * `latest`. Returns false when npm has the version already.
 */
export async function publishBeta(options: BetaOptions) {
  if (!(await hasNewBeta(options))) return false;
  const { dir, registry } = options;
  const args = ["publish", "--json", "--tag", "beta", "--access", "public"];
  args.push("--no-git-checks", "--registry", `${registry}/`);
  try {
    await execFileAsync("pnpm", args, { cwd: dir });
    return true;
  } catch (error) {
    const message = getPublishError(error);
    // An earlier run published it, and npm did not show it yet.
    if (/cannot publish over (?:the )?previously /i.test(message ?? "")) {
      return false;
    }
    // pnpm does not say when npm refused the sign-in of the workflow. It then
    // tries without one, and shows only the answer to that.
    throw new Error(
      `${message ?? "pnpm could not publish the beta"}\nIs this workflow a trusted publisher of the package on npm?`,
      { cause: error },
    );
  }
}
