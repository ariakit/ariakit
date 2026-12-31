// The local version of the CLI and the MCP server. It runs the source of this
// checkout with the files of this checkout:
//
//   pnpm -w ariakit add dialog --cwd ../my-app
//
// Only for work on this repository. Nothing here is in the npm package.
import { registerHooks } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import { getBuildFailure, replaceFetch } from "./answer.ts";
import { getSessionWorktree, runServer } from "./session-checkout.ts";
import { createLocalStore } from "./versions.ts";

const rootDir = resolve(import.meta.dirname, "../../../..");
const programDir = join(rootDir, "packages/ariakit/src");

/** The modules of the program that have another version here. */
const replacements = new Map(
  ["login-file.ts", "program-command.ts"].map((name) => [
    pathToFileURL(join(programDir, name)).href,
    pathToFileURL(join(import.meta.dirname, name)).href,
  ]),
);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    return { ...result, url: replacements.get(result.url) ?? result.url };
  },
});

function buildInWorker(id: string, dir: string) {
  // Not to stdout, which can be JSON or the protocol of the MCP server.
  console.error("Building the files of this checkout, which takes a moment.");
  return new Promise<void>((resolve, reject) => {
    const file = new URL("./build.ts", import.meta.url);
    const worker = new Worker(file, { workerData: { id, dir, rootDir } });
    worker.on("error", reject);
    worker.on("exit", () => resolve());
  });
}

const store = createLocalStore({
  rootDir,
  cacheDir: join(rootDir, "node_modules/.cache/ariakit-local"),
  build: buildInWorker,
});

const { getOrigin } = await import("../../../ariakit/src/api.ts");
const { exit } = await import("../../../ariakit/src/exit.ts");
const { formatJson } = await import("../../../ariakit/src/terminal.ts");

replaceFetch(getOrigin(), {
  store,
  notice: `This is the local version of Ariakit from ${rootDir}, not the published one.`,
});

/** Builds before the program starts, which limits the time of a request. */
async function prepareCommand(json: boolean) {
  try {
    await store.prepare();
  } catch (error) {
    const failure = getBuildFailure(error);
    if (json) {
      console.log(formatJson({ ok: false, ...failure }));
    }
    console.error(`error: ${failure.message}`);
    await exit(1);
  }
}

const [command = "", ...options] = process.argv.slice(2);

if (command === "mcp") {
  const sessionDir = process.env.ARIAKIT_SESSION_DIR;
  const worktree = getSessionWorktree(rootDir, sessionDir);
  if (worktree) {
    process.exit(await runServer(worktree));
  }
  // The editor waits for the start, but not for the files. A call says it when
  // this fails.
  store.prepare().catch(() => {});
} else if (!options.includes("--help") && !options.includes("-h")) {
  if (["list", "docs", "add", "update"].includes(command)) {
    await prepareCommand(options.includes("--json"));
  }
}

// pnpm starts this in the root, but the person can be elsewhere.
process.chdir(process.env.INIT_CWD ?? process.cwd());

await import("../../../ariakit/src/index.ts");
