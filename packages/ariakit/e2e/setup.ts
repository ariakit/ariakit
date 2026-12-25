// Makes everything that the tests share: two versions of our files, the npm
// packages, the command, and a local server of the app.
import { spawn } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { packWorkspace } from "../../ariakit-scripts/src/cli-version-test/packages.ts";
import { getFreePort } from "../../ariakit-scripts/src/cli-version-test/pages.ts";
import { run } from "../../ariakit-scripts/src/cli-version-test/run.ts";
import { buildProgram } from "../src/build.ts";
import { manifestSchema } from "../src/protocol.ts";
import { rootPath, saveContext } from "./utils/context.ts";

/**
 * The commit of the first version. The second one is this checkout. Use a newer
 * commit when the packages of this one no longer install, or when an update
 * from it has conflicts in lines that nobody edited.
 */
const firstCommit = "3abba21a6cad65054792bcf88dd0eb5182d46513";

const secret = "a secret that only these tests use";

/**
 * Writes the texts of the first commit to where the builder reads them today.
 * That commit has them in one list. Remove this when the first commit has a
 * `componentDescription` in the `preview.json` file of each component.
 */
async function writeComponentTexts(path: string) {
  const list = join(path, "packages/ariakit-ui/src/component-texts.ts");
  const { componentTexts } = await import(pathToFileURL(list).href);
  const texts = Object.entries<{ title: string; use: string }>(componentTexts);
  for (const [name, { title, use }] of texts) {
    const folder = join(path, "app/src/recipes", name);
    const file = join(folder, "preview.json");
    mkdirSync(folder, { recursive: true });
    const metadata = existsSync(file)
      ? JSON.parse(readFileSync(file, "utf8"))
      : { title };
    metadata.componentDescription = use;
    writeFileSync(file, JSON.stringify(metadata));
  }
}

/**
 * Gets the commit of the first version, with its packages. It has a repository
 * of its own, because a fetch of one commit changes the history of a clone.
 */
async function checkOutFirstCommit(path: string) {
  const url = "https://github.com/ariakit/ariakit.git";
  await run("git", ["init", "--quiet", path], rootPath);
  await run("git", ["fetch", "--depth", "1", url, firstCommit], path);
  await run("git", ["checkout", "--quiet", "FETCH_HEAD"], path);
  await writeComponentTexts(path);
  const args = ["--frozen-lockfile", "--ignore-scripts", "--no-runtime"];
  await run("pnpm", ["install", ...args, "--filter", "app..."], path);
}

async function buildVersion(version: string, path: string, source = rootPath) {
  const args = ["--version", version, "--out", path, "--source", source];
  await run("pnpm", ["-F", "app", "run", "cli-version", ...args], rootPath);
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
  const end = performance.now() + 120_000;
  const isRunning = () => child.exitCode == null && child.signalCode == null;
  while (performance.now() < end && isRunning()) {
    const response = await fetch(`${url}/api/auth/get-session`).catch(
      () => null,
    );
    if (response?.ok) return url;
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
  }
  const lines = readFileSync(logPath, "utf8").split("\n").slice(-40);
  throw new Error(`The server did not start\n${lines.join("\n")}`);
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
