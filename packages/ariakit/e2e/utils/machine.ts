import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { constants } from "node:os";
import { join } from "node:path";
import type { Result } from "../../src/protocol.ts";
import { loginFileSchema } from "../../src/protocol.ts";
import { getContext } from "./context.ts";
import { waitAtMost } from "./wait.ts";

export interface RunResult {
  /** As in a shell: 130 when Ctrl+C ended the command. */
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface JsonResult<T> {
  exitCode: number;
  result: Result<T>;
}

export interface StartOptions {
  env?: NodeJS.ProcessEnv;
  /** A program that starts the command, with its own arguments. */
  prefix?: string[];
  /** Starts the command for a person at a terminal, and not for an agent. */
  hasTerminal?: boolean;
}

export interface RunningCommand {
  result: Promise<RunResult>;
  isRunning: () => boolean;
  /** Everything that the command printed until now. */
  getOutput: () => string;
  /** Fails when the command does not end in this time. */
  waitForEnd: (seconds: number) => Promise<RunResult>;
  /**
   * Stops the command as Ctrl+C does in a terminal, where each program that the
   * command started gets the signal too. Fails when it does not end soon.
   */
  interrupt: () => Promise<RunResult>;
  /**
   * Ends the command and its programs at once, as a computer without power. At
   * a terminal, only the terminal ends so, and the command gets `SIGHUP`.
   */
  kill: () => void;
}

/** A computer with a login file of its own. */
export interface Machine {
  env: NodeJS.ProcessEnv;
  /** Starts `ariakit` in a folder and does not wait for its end. */
  start: (
    path: string,
    args: string[],
    options?: StartOptions,
  ) => RunningCommand;
  /** Runs `ariakit` in a folder and without a terminal, as an agent does. */
  run: (path: string, ...args: string[]) => Promise<RunResult>;
  /** The same with `--json`, which prints one result. */
  runJson: <T = unknown>(
    path: string,
    ...args: string[]
  ) => Promise<JsonResult<T>>;
  /** What the login file has for the local server. */
  readLogin: () => { token?: string; deviceCode?: string };
  /** Fails when a text has a token or a secret code of this machine. */
  checkOutput: (text: string) => void;
}

const openCommands = new Set<RunningCommand>();

/** Ends what a test left behind, such as after a failure. */
export function killCommands() {
  for (const command of openCommands) {
    command.kill();
  }
}

/** Reads what a command with `--json` printed. */
export function parseJson<T>(output: RunResult): JsonResult<T> {
  const { exitCode, stdout, stderr } = output;
  try {
    return { exitCode, result: JSON.parse(stdout) };
  } catch {
    throw new Error(`Expected one result as JSON\n${stdout}\n${stderr}`);
  }
}

export function createMachine(
  configPath: string,
  url = getContext().url,
): Machine {
  const { command } = getContext();
  const loginPath = join(configPath, "ariakit/login.json");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ARIAKIT_URL: url,
    XDG_CONFIG_HOME: configPath,
    XDG_CACHE_HOME: configPath,
  };
  // Playwright sets it, and then the command would write colors.
  delete env.FORCE_COLOR;
  // Without the variables that tell the command that no person is there, such
  // as `CI`.
  const terminalEnv: NodeJS.ProcessEnv = {
    PATH: env.PATH,
    HOME: env.HOME,
    TERM: "xterm-256color",
    ARIAKIT_URL: url,
    XDG_CONFIG_HOME: configPath,
    XDG_CACHE_HOME: configPath,
  };
  // The command deletes a secret from the file when it is used.
  const secrets = new Set<string>();

  const readLogin = () => {
    if (!existsSync(loginPath)) return {};
    const text = readFileSync(loginPath, "utf8");
    const { logins } = loginFileSchema.parse(JSON.parse(text));
    const { token, pending } = logins[url] ?? {};
    return { token, deviceCode: pending?.deviceCode };
  };

  const checkOutput = (text: string) => {
    for (const secret of Object.values(readLogin())) {
      if (secret) secrets.add(secret);
    }
    if (Array.from(secrets).some((secret) => text.includes(secret))) {
      throw new Error("The output has a token or a secret code");
    }
  };

  const start: Machine["start"] = (path, args, options = {}) => {
    const { prefix = [], hasTerminal = false } = options;
    const line = [...prefix, command, ...args];
    const [program = command, ...programArgs] = hasTerminal
      ? [
          "script",
          "-qec",
          line.map((part) => `'${part}'`).join(" "),
          "/dev/null",
        ]
      : line;
    const child = spawn(program, programArgs, {
      cwd: path,
      env: options.env ?? (hasTerminal ? terminalEnv : env),
      // A process group of its own, as in a terminal.
      detached: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (data) => (stdout += data));
    child.stderr.setEncoding("utf8").on("data", (data) => (stderr += data));
    // A terminal can end before it reads the last character.
    child.stdin.on("error", () => {});
    if (!hasTerminal) child.stdin.end();
    const result = new Promise<RunResult>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", (code, signal) => {
        clearTimeout(timer);
        openCommands.delete(runningCommand);
        const exitCode = signal ? 128 + constants.signals[signal] : code;
        resolve({ exitCode: exitCode ?? 1, stdout, stderr });
      });
    }).then((result) => {
      checkOutput(stdout + stderr);
      return result;
    });
    const send = (signal: NodeJS.Signals) => {
      if (!child.pid) return;
      // Another program can have the id of a process that ended.
      if (!openCommands.has(runningCommand)) return;
      try {
        process.kill(-child.pid, signal);
      } catch {
        // All of its programs ended already.
      }
    };
    const waitForEnd = (seconds: number) =>
      waitAtMost(
        seconds,
        () => `the end of the command\n${stdout}\n${stderr}`,
        result,
      );
    const runningCommand: RunningCommand = {
      result,
      waitForEnd,
      isRunning: () => child.exitCode == null && child.signalCode == null,
      getOutput: () => stdout + stderr,
      interrupt() {
        if (!openCommands.has(runningCommand)) return result;
        // The terminal makes the signal from this character.
        if (hasTerminal) child.stdin.write("\x03");
        else send("SIGINT");
        return waitForEnd(15);
      },
      kill: () => send("SIGKILL"),
    };
    openCommands.add(runningCommand);
    const endLate = () => {
      runningCommand.kill();
      // A program outside of the group can keep them open.
      child.stdout.destroy();
      child.stderr.destroy();
    };
    const timer = setTimeout(endLate, 2 * 60 * 1000);
    return runningCommand;
  };

  const run: Machine["run"] = (path, ...args) => start(path, args).result;

  return {
    env,
    start,
    run,
    readLogin,
    checkOutput,
    async runJson(path, ...args) {
      return parseJson(await run(path, ...args, "--json"));
    },
  };
}
