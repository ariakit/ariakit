import { spawn } from "node:child_process";
import { once } from "node:events";
import type { InstallCommand } from "./protocol.ts";

/** How long a package manager can take to stop. */
const STOP_TIMEOUT = 5_000;

export interface InstallPackagesParams {
  command: InstallCommand;
  /** The folder of the project. */
  cwd: string;
  signal?: AbortSignal;
}

/** Ends a program with all programs that it started. */
function stop(pid: number, signal: NodeJS.Signals) {
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  try {
    process.kill(-pid, signal);
  } catch {
    // They ended already.
  }
}

/**
 * Runs one command, shows what it prints, and returns if it worked. It ends
 * only after the last program of the command, also when the signal aborts,
 * because this program then puts files back that a package manager could still
 * change.
 */
async function run(
  command: string,
  { cwd, signal }: Pick<InstallPackagesParams, "cwd" | "signal">,
) {
  signal?.throwIfAborted();
  console.error(`$ ${command}`);
  const child = spawn(command, {
    cwd,
    // On Windows, the package managers are scripts, and only a shell runs them.
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    // A group of its own, so that `stop` reaches each program in it.
    detached: process.platform !== "win32",
  });
  for (const stream of [child.stdout, child.stderr]) {
    // The output of this program is only the result. This is no `pipe`, which
    // stops to read when the reader of this program is gone. The package
    // manager would then wait forever.
    stream.on("data", (chunk: Buffer) => process.stderr.write(chunk));
  }
  let timer: NodeJS.Timeout | undefined;
  const onAbort = () => {
    const { pid } = child;
    if (pid == null) return;
    stop(pid, "SIGTERM");
    timer = setTimeout(() => {
      stop(pid, "SIGKILL");
      // A program that left the group can keep them open.
      child.stdout.destroy();
      child.stderr.destroy();
    }, STOP_TIMEOUT);
  };
  signal?.addEventListener("abort", onAbort);
  try {
    await once(child, "close");
  } catch (error) {
    // There is no shell, or the folder of the project is gone.
    console.error(String(error));
  } finally {
    signal?.removeEventListener("abort", onAbort);
    clearTimeout(timer);
  }
  return child.exitCode === 0;
}

/** Installs packages, and returns if it worked. */
export async function installPackages({
  command: { commands },
  cwd,
  signal,
}: InstallPackagesParams) {
  for (const command of commands) {
    if (!(await run(command, { cwd, signal }))) return false;
  }
  return true;
}
