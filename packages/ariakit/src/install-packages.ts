import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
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
async function stop(pid: number, signal: NodeJS.Signals) {
  if (process.platform === "win32") {
    const args = ["/pid", String(pid), "/t", "/f"];
    const taskkill = spawn("taskkill", args, { stdio: "ignore" });
    // An error means that there is no such program, so nothing can stop them.
    await once(taskkill, "close").catch(() => {});
    return;
  }
  try {
    process.kill(-pid, signal);
  } catch {
    // They ended already.
  }
}

/** Whether a program of the group still runs. Windows has no such groups. */
function isRunning(pid: number) {
  if (process.platform === "win32") return false;
  try {
    return process.kill(-pid, 0);
  } catch {
    return false;
  }
}

/**
 * Waits for the programs that do not print here, because they can still run.
 * After the kill, this could be endless: some containers never remove an ended
 * program from the group.
 */
async function waitForGroup(pid: number, killed: AbortSignal) {
  while (!killed.aborted && isRunning(pid)) {
    await wait(20);
  }
}

/**
 * Runs one command, shows what it prints, and returns if it worked. It ends
 * only after the last program of the command when it failed or the signal
 * aborts, because this program then puts files back that a package manager
 * could still change.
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
  let stopping: Promise<void> | undefined;
  const killed = new AbortController();
  const stopAll = () => {
    const { pid } = child;
    if (pid == null) return;
    if (timer) return;
    stopping = stop(pid, "SIGTERM");
    timer = setTimeout(() => {
      void stop(pid, "SIGKILL");
      killed.abort();
      // A program that left the group can keep them open.
      child.stdout.destroy();
      child.stderr.destroy();
    }, STOP_TIMEOUT);
  };
  signal?.addEventListener("abort", stopAll);
  try {
    await once(child, "close");
    if (child.exitCode !== 0 && process.platform !== "win32") {
      // npm does not wait for the other scripts when one fails. On Windows,
      // nothing finds the programs of a shell that ended.
      stopAll();
    }
    await stopping;
    if (stopping && child.pid != null) {
      await waitForGroup(child.pid, killed.signal);
    }
  } catch (error) {
    // There is no shell, or the folder of the project is gone.
    console.error(String(error));
  } finally {
    signal?.removeEventListener("abort", stopAll);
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
