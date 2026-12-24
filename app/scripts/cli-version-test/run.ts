/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export class CommandError extends Error {}

/** Runs a command. The error of a failure has all of its output. */
export async function run(command: string, args: string[], cwd: string) {
  const env = { ...process.env, CI: "true", NEXT_TELEMETRY_DISABLED: "1" };
  try {
    await execFileAsync(command, args, {
      cwd,
      env,
      // Type errors of all files can be long.
      maxBuffer: 256 * 1024 * 1024,
    });
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const { stdout = "", stderr = "" } = error as Error & {
      stdout?: string;
      stderr?: string;
    };
    const output = `${stdout}\n${stderr}`.trim() || error.message;
    throw new CommandError(
      `${[command, ...args].join(" ")} failed in ${cwd}\n${output}`,
    );
  }
}
