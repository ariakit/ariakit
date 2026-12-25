import { join } from "node:path";

export const rootPath = join(import.meta.dirname, "../../../..");

/** The older version, and the one of this checkout. */
export type VersionName = "first" | "second";

/** What the setup made for all tests. */
export interface TestContext {
  /** The folder of the whole run. */
  path: string;
  /** The address of the local server of the app. */
  url: string;
  /** The secret that the server signs its cookies with. */
  secret: string;
  /** The command `ariakit`, from the package as it would be on npm. */
  command: string;
  /** The archive of each package of the workspace that our files need. */
  archives: Record<string, string>;
  /** The folder of each version, as the builder wrote it. */
  versionPaths: Record<VersionName, string>;
}

const variable = "ARIAKIT_E2E_CONTEXT";

// Playwright starts the workers with the environment that the setup leaves.
export function saveContext(context: TestContext) {
  process.env[variable] = JSON.stringify(context);
}

export function getContext(): TestContext {
  const text = process.env[variable];
  if (!text) throw new Error("The setup did not run");
  return JSON.parse(text);
}
