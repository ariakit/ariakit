import { execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildProgram } from "../build.ts";

let program: Promise<string> | undefined;

/**
 * Builds the program into a temporary folder and returns its path. It builds
 * once for each test file, because the unit tests of CI run without a build.
 */
export function getProgram() {
  if (!program) {
    const folder = mkdtempSync(join(tmpdir(), "ariakit-program-"));
    process.once("exit", () =>
      rmSync(folder, { recursive: true, force: true }),
    );
    program = buildProgram(folder);
  }
  return program;
}

const noProxy = { NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" };

export interface RunProgramOptions {
  cwd?: string;
  /** Added to the environment of the test. */
  env?: Record<string, string>;
}

/** Runs the built program without a terminal, as an agent does. */
export async function runProgram(
  args: string[],
  { cwd, env }: RunProgramOptions = {},
) {
  const path = await getProgram();
  return new Promise<{ exitCode: number; stdout: string; stderr: string }>(
    (resolve, reject) => {
      const child = execFile(
        process.execPath,
        [path, ...args],
        // The proxy of a developer cannot reach the server of a test.
        { cwd, env: { ...process.env, ...noProxy, ...env } },
        (error, stdout, stderr) => {
          if (child.exitCode == null) return reject(error);
          resolve({ exitCode: child.exitCode, stdout, stderr });
        },
      );
      child.stdin?.end();
    },
  );
}
