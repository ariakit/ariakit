import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { text as readText } from "node:stream/consumers";
import { afterAll, vi } from "vitest";
import { buildProgram } from "../build.ts";
import { quote } from "../next-steps.ts";

let program: Promise<string> | undefined;
let programFolder: string | undefined;

// Vitest ends its workers with a signal, so `exit` of the process never comes.
afterAll(() => {
  if (!programFolder) return;
  rmSync(programFolder, { recursive: true, force: true });
});

/**
 * Builds the program into a temporary folder and returns its path. It builds
 * once for each test file, because the unit tests of CI run without a build.
 */
export function getProgram() {
  if (!program) {
    programFolder = mkdtempSync(join(tmpdir(), "ariakit-program-"));
    program = buildProgram(programFolder);
  }
  return program;
}

// The proxy of a developer cannot reach the server of a test.
const noProxy = { NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" };

export interface RunProgramOptions {
  cwd?: string;
  /** Added to the environment of the test. */
  env?: Record<string, string>;
  /**
   * How much the program can write into a file, as on a full disk. In blocks of
   * 512 bytes, or 1024 in some shells. Not on Windows.
   */
  freeBlocks?: number;
  /** A file that gets the output, as with `>` in a shell. Not on Windows. */
  outputPath?: string;
}

/** Runs the built program without a terminal, as an agent does. */
export async function runProgram(
  args: string[],
  { cwd, env, freeBlocks, outputPath }: RunProgramOptions = {},
) {
  const program = [process.execPath, await getProgram(), ...args];
  const script = [
    freeBlocks != null && `ulimit -f ${freeBlocks};`,
    outputPath && `exec > ${quote(outputPath)};`,
  ].filter(Boolean);
  const shell = ["sh", "-c", `${script.join(" ")} exec "$@"`, "sh"];
  const [file = "", ...fileArgs] = script.length
    ? [...shell, ...program]
    : program;
  return new Promise<{ exitCode: number; stdout: string; stderr: string }>(
    (resolve, reject) => {
      const child = execFile(
        file,
        fileArgs,
        { cwd, env: { ...process.env, ...noProxy, ...env } },
        (error, stdout, stderr) => {
          if (child.exitCode == null) return reject(error);
          // The test server makes these. Nobody may see them.
          if (/\b(?:token|device-code)-\w/.test(stdout + stderr)) {
            return reject(new Error("The program printed a secret"));
          }
          resolve({ exitCode: child.exitCode, stdout, stderr });
        },
      );
      child.stdin?.end();
    },
  );
}

/**
 * Starts the built program without waiting for its end, for a test that does
 * something while it runs. With `using`, no failed test leaves it behind.
 */
export async function startProgram(
  args: string[],
  { cwd, env }: RunProgramOptions = {},
) {
  return spawn(process.execPath, [await getProgram(), ...args], {
    cwd,
    env: { ...process.env, ...noProxy, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export interface RunAndStopOptions extends RunProgramOptions {
  signal?: NodeJS.Signals;
  /** Whether it is time for the signal. Gets what the program printed. */
  isReady: (output: string) => boolean;
}

/**
 * Runs the built program, and stops it with a signal such as Ctrl+C. The signal
 * comes two times, because npm sends it again to the program of `npx`.
 */
export async function runAndStop(
  args: string[],
  { signal = "SIGINT", isReady, ...options }: RunAndStopOptions,
) {
  using child = await startProgram(args, options);
  let output = "";
  let isSent = false;
  const check = () => {
    if (isSent || !isReady(output)) return;
    isSent = true;
    child.kill(signal);
    setTimeout(() => child.kill(signal), 300);
  };
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk: Buffer) => {
      output += chunk;
      check();
    });
  }
  const [stdout, stderr, [exitCode]] = await Promise.all([
    readText(child.stdout),
    readText(child.stderr),
    once(child, "close"),
    vi.waitUntil(
      () => {
        check();
        return isSent;
      },
      { timeout: 5_000 },
    ),
  ]);
  return { exitCode, stdout, stderr };
}
