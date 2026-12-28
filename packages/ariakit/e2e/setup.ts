// Makes everything that the tests share: two versions of our files, the npm
// packages, the command, and a local server of the app.
import { spawn } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { chromium } from "@playwright/test";
import { packWorkspace } from "../../ariakit-scripts/src/cli-version-test/packages.ts";
import { getFreePort } from "../../ariakit-scripts/src/cli-version-test/pages.ts";
import { run } from "../../ariakit-scripts/src/cli-version-test/run.ts";
import { buildProgram } from "../src/build.ts";
import { manifestSchema } from "../src/protocol.ts";
import { rootPath, saveContext } from "./utils/context.ts";

/**
 * The commit of the first version. The second one is this checkout. In this
 * commit, a component and its style recipe have two files, and an update must
 * put them together. Use a newer commit when the packages of this one no longer
 * install, or when an update from it has conflicts in lines that nobody edited.
 *
 * GitHub keeps this commit in the history of a pull request, also after a
 * squash or without the branch that it was on.
 * https://github.com/ariakit/ariakit/pull/9101
 */
const firstCommit = "3abba21a6cad65054792bcf88dd0eb5182d46513";

const secret = "a secret that only these tests use";

/**
 * Gets the commit of the first version, with its packages. It has a repository
 * of its own, because a fetch of one commit changes the history of a clone.
 */
async function checkOutFirstCommit(path: string) {
  const url = "https://github.com/ariakit/ariakit.git";
  await run("git", ["init", "--quiet", path], rootPath);
  await run("git", ["fetch", "--depth", "1", url, firstCommit], path);
  await run("git", ["checkout", "--quiet", "FETCH_HEAD"], path);
  const args = ["--frozen-lockfile", "--ignore-scripts", "--no-runtime"];
  await run("pnpm", ["install", ...args, "--filter", "app..."], path);
}

/** Builds a version of a checkout with the builder that this checkout has. */
async function buildVersion(version: string, path: string, source = rootPath) {
  const args = ["--version", version, "--out", path];
  await run("pnpm", ["-F", "app", "run", "cli-version", ...args], source);
  return path;
}

/** Packs our package as it would be on npm, and installs its command. */
async function installCommand(path: string) {
  // A copy, because the build and the archive would be in the repository.
  const source = join(path, "source");
  cpSync(join(rootPath, "packages/ariakit"), source, {
    recursive: true,
    filter: (path) => !["node_modules", "dist", "e2e"].includes(basename(path)),
  });
  await buildProgram(join(source, "dist"));
  const archive = join(path, "ariakit.tgz");
  await run("pnpm", ["pack", "--out", archive], source);
  const args = ["--prefix", path, "--no-audit", "--no-fund", "--offline"];
  await run("npm", ["install", ...args, archive], path);
  return join(path, "node_modules/.bin/ariakit");
}

async function startServer(path: string) {
  const port = await getFreePort();
  const logPath = join(path, "server.log");
  const log = openSync(logPath, "w");
  const child = spawn("pnpm", ["-F", "app", "run", "dev"], {
    cwd: rootPath,
    // A process group of its own, because pnpm starts more processes.
    detached: true,
    stdio: ["ignore", log, log],
    env: {
      ...process.env,
      APP_PORT: `${port}`,
      BETTER_AUTH_SECRET: secret,
      // Astro stays in the background when it finds an agent.
      ASTRO_DEV_BACKGROUND: "0",
    },
  });
  // Before the listener that removes the folder of the log.
  process.prependOnceListener("exit", () => {
    if (!child.pid) return;
    try {
      process.kill(-child.pid);
    } catch {
      // The server ended before, and an error here skips the next listener.
    }
  });
  const url = `http://localhost:${port}`;
  const signal = AbortSignal.timeout(120_000);
  const isRunning = () => child.exitCode == null && child.signalCode == null;
  const waitFor = async (route: string) => {
    while (!signal.aborted && isRunning()) {
      try {
        const response = await fetch(url + route, { signal });
        await response.text();
        if (response.ok) return;
      } catch {
        // The server may still be starting or reload during the response.
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });
    }
    const lines = readFileSync(logPath, "utf8").split("\n").slice(-40);
    throw new Error(
      `The server did not start at ${route}\n${lines.join("\n")}`,
    );
  };
  await waitFor("/api/auth/get-session");
  // Even after the API responds, Vite can take longer than a browser
  // navigation to prepare the first page and reload the server.
  await waitFor("/sign-in/");
  return url;
}

/**
 * Opens the pages of the sign-in once. On the first visit, Vite can find a
 * package that it did not prepare yet, and then it loads the page again, which
 * empties a form.
 */
async function openPages(url: string) {
  await using browser = await chromium.launch({ channel: "chromium" });
  const page = await browser.newPage();
  for (const path of ["/sign-in/", "/sign-up/", "/plus/", "/device/"]) {
    await page.goto(url + path, { waitUntil: "networkidle" });
  }
}

export default async function setup() {
  const path = mkdtempSync(join(tmpdir(), "ariakit-e2e-"));
  // Playwright does not call a teardown when Ctrl+C ends the setup.
  process.once("exit", () =>
    rmSync(path, { recursive: true, force: true, maxRetries: 5 }),
  );
  const commandPath = join(path, "command");
  const versionsPath = join(path, "versions");
  const checkoutPath = join(path, "checkout");
  mkdirSync(commandPath);
  const steps = [
    installCommand(commandPath),
    checkOutFirstCommit(checkoutPath).then(() =>
      buildVersion("2020-01-01", join(versionsPath, "first"), checkoutPath),
    ),
    buildVersion("2020-01-02", join(versionsPath, "second")),
  ] as const;
  // When one fails, the others would still write into the folder.
  await Promise.allSettled(steps);
  const [command, first, second] = await Promise.all(steps);
  const manifest = manifestSchema.parse(
    JSON.parse(readFileSync(join(second, "manifest.json"), "utf8")),
  );
  // Not at the same time as the other steps, because it changes the
  // `package.json` files, which the builder and the server read.
  const archives = await packWorkspace(
    Object.keys(manifest.packages),
    join(path, "archives"),
  );
  const url = await startServer(path);
  await openPages(url);
  saveContext({
    path,
    url,
    secret,
    command,
    archives,
    versionPaths: { first, second },
  });
}
