import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Result } from "../../src/protocol.ts";
import { loginFileSchema } from "../../src/protocol.ts";
import { getContext } from "./context.ts";

export interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface JsonResult<T> {
  exitCode: number;
  result: Result<T>;
}

/** A computer with a login file of its own. */
export interface Machine {
  env: NodeJS.ProcessEnv;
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

export function createMachine(configPath: string): Machine {
  const { command, url } = getContext();
  const loginPath = join(configPath, "ariakit/login.json");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ARIAKIT_URL: url,
    XDG_CONFIG_HOME: configPath,
  };
  // Playwright sets it, and then the command would write colors.
  delete env.FORCE_COLOR;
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

  const run: Machine["run"] = async (path, ...args) => {
    const result = await new Promise<RunResult>((resolve, reject) => {
      const child = execFile(
        command,
        args,
        // The plan of an update has the text of many files.
        { cwd: path, env, timeout: 2 * 60 * 1000, maxBuffer: 2 ** 28 },
        (error, stdout, stderr) => {
          if (child.exitCode == null) return reject(error);
          resolve({ exitCode: child.exitCode, stdout, stderr });
        },
      );
      child.stdin?.end();
    });
    checkOutput(result.stdout + result.stderr);
    return result;
  };

  return {
    env,
    run,
    readLogin,
    checkOutput,
    async runJson(path, ...args) {
      const { exitCode, stdout, stderr } = await run(path, ...args, "--json");
      try {
        return { exitCode, result: JSON.parse(stdout) };
      } catch {
        throw new Error(`Expected one result as JSON\n${stdout}\n${stderr}`);
      }
    },
  };
}
