import { setTimeout } from "node:timers/promises";
import type { JsonResult } from "./machine.ts";

function createResultError(expected: string, json: JsonResult<unknown>) {
  const text = JSON.stringify(json, null, 2);
  return new Error(`Expected ${expected}, but the command returned\n${text}`);
}

/** Checks that a command did its work, and returns the value. */
export function getValue<T>(json: JsonResult<T>): T {
  const { exitCode, result } = json;
  if (exitCode === 0 && result.ok) return result.value;
  throw createResultError("a value", json);
}

/** Checks that a command asks for a sign-in, and returns the link and code. */
export function getSignIn(json: JsonResult<unknown>) {
  const { exitCode, result } = json;
  const isSignIn = !result.ok && result.code === "SIGN_IN";
  if (exitCode === 2 && isSignIn) return result.data;
  throw createResultError("a sign-in", json);
}

/** Checks that an update stopped, and returns the lines to choose from. */
export function getConflicts(json: JsonResult<unknown>) {
  const { exitCode, result } = json;
  const isConflict = !result.ok && result.code === "CONFLICT";
  if (exitCode === 2 && isConflict) return result.data.conflicts;
  throw createResultError("a conflict", json);
}

/**
 * Runs a command again until it has the login. One run never waits, and it asks
 * the server only once in some seconds.
 */
export async function runWhenAllowed<T>(run: () => Promise<JsonResult<T>>) {
  const end = performance.now() + 30_000;
  while (true) {
    const json = await run();
    const { result } = json;
    const isWaiting = !result.ok && result.code === "SIGN_IN";
    if (!isWaiting || performance.now() > end) return getValue(json);
    await setTimeout(1000);
  }
}
