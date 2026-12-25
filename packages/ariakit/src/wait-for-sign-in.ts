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
 * must start again.
 */
export async function waitForSignIn(
  client: Client,
  { data }: SignInFailure,
): Promise<Result<SessionAnswer>> {
  while (true) {
    await wait(CHECK_INTERVAL);
    const result = await continueSignIn(client);
    if (result.ok) return result;
    // The network can come back, such as on a train.
    if (result.code === "NETWORK" && Date.now() < data.expiresAt) continue;
    if (result.code !== "SIGN_IN") return result;
    if (result.data.userCode !== data.userCode) return result;
  }
}
