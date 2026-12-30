// The Claude desktop app starts the MCP server of a worktree session in the
// main checkout, so that server has to start the one of the worktree in its
// place.
// https://code.claude.com/docs/en/desktop#where-mcp-servers-start-in-a-worktree-session
import { execFileSync, spawn } from "node:child_process";
import { join } from "node:path";

function getCheckout(dir: string) {
  const args = ["rev-parse", "--path-format=absolute"];
  args.push("--show-toplevel", "--git-common-dir");
  try {
    const stdout = execFileSync("git", ["-C", dir, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const [rootDir, commonDir] = stdout.trim().split("\n");
    return { rootDir, commonDir };
  } catch {
    // Not a folder of a repository. An agent that does not replace the variable
    // in `.mcp.json` passes its name.
    return;
  }
}

/**
 * Finds the worktree that the session of an agent is in, when the server
 * started in the main checkout instead.
 */
export function getSessionWorktree(rootDir: string, sessionDir?: string) {
  if (!sessionDir) return;
  const session = getCheckout(sessionDir);
  if (!session) return;
  // Only the main checkout has the common folder. With `claude --worktree`, the
  // server is already in the worktree, but the session folder is the one where
  // the person started the command.
  if (session.commonDir !== join(rootDir, ".git")) return;
  if (session.rootDir === rootDir) return;
  return session.rootDir;
}

/** Runs the MCP server of another checkout with the streams of this process. */
export function runServer(rootDir: string) {
  // The same command as in `.mcp.json`. With pnpm, a new worktree gets its
  // packages first, but pnpm turns that off for the scripts that it runs.
  const args = ["--workspace-root", "--silent", "ariakit", "mcp"];
  const env = { ...process.env, pnpm_config_verify_deps_before_run: undefined };
  const server = spawn("pnpm", args, { cwd: rootDir, env, stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => server.kill(signal));
  }
  return new Promise<number>((resolve, reject) => {
    server.on("error", reject);
    server.on("exit", (code) => resolve(code ?? 1));
  });
}
