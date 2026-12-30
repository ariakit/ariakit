import { setTimeout as wait } from "node:timers/promises";
import type { Failure } from "./api.ts";
import type { Client, Result, SessionAnswer } from "./protocol.ts";
import { continueSignIn } from "./sign-in.ts";

/**
 * Most of these checks only read the login file, because the sign-in knows when
 * it can ask the server again.
 */
const CHECK_INTERVAL = 1_000;

export type SignInFailure = Extract<Failure, { code: "SIGN_IN" }>;

/**
 * Waits until the person allows the code. Another result is that the person
 * refused it, or that it is too old. Then there is a new code, and somebody
 * must start again. When the signal aborts, the promise rejects with its
 * reason.
 */
export async function waitForSignIn(
  client: Client,
  { data }: SignInFailure,
  signal: AbortSignal,
): Promise<Result<SessionAnswer>> {
  while (true) {
    await wait(CHECK_INTERVAL, undefined, { signal }).catch(() => {});
    signal.throwIfAborted();
    const result = await continueSignIn(client, signal);
    if (result.ok) return result;
    // The network can come back, such as on a train.
    if (result.code === "NETWORK" && Date.now() < data.expiresAt) continue;
    if (result.code !== "SIGN_IN") return result;
    if (result.data.userCode !== data.userCode) return result;
  }
}
