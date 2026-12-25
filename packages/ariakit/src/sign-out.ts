import { getFailure, send } from "./api.ts";
import {
  LOGIN_REQUEST_TIMEOUT,
  lockLogin,
  readLogin,
  removeLogin,
} from "./login-file.ts";
import type { Client } from "./protocol.ts";

export interface SignOutValue {
  /** False when this machine had no login. */
  wasSignedIn: boolean;
  /** Why the server did not end the login. The machine has none in any case. */
  problem?: string;
}

// The disk is full, the person used all of their space, or a file is too large.
const spaceCodes = ["ENOSPC", "EDQUOT", "EFBIG"];

function hasNoSpace(error: unknown) {
  if (!(error instanceof Error)) return false;
  if (!("code" in error)) return false;
  return spaceCodes.includes(String(error.code));
}

/** Returns the problem, or undefined when the server ended the login. */
async function endLogin(client: Client, token: string) {
  const result = await send({
    client,
    path: "/api/cli/v1/session",
    method: "DELETE",
    token,
    timeout: LOGIN_REQUEST_TIMEOUT,
  });
  if (!result.ok) return result.message;
  if (result.value.status === 204) return;
  const failure = getFailure(result.value);
  // It ended before, such as with a new password.
  if (failure.code === "SIGN_IN") return;
  return failure.message;
}

/** Ends the login of this machine, and an open sign-in. */
export async function signOut(client: Client): Promise<SignOutValue> {
  const { token, pending } = readLogin();
  if (!token && !pending) return { wasSignedIn: false };
  // The login can go away without space for the lock. After any other error, it
  // would maybe stay here, but the server would not know it any more.
  await using _lock = await lockLogin().catch((error: unknown) => {
    if (hasNoSpace(error)) return null;
    throw error;
  });
  // Another process can have finished the sign-in while this one waited.
  const login = readLogin();
  const problem = login.token && (await endLogin(client, login.token));
  removeLogin();
  return { wasSignedIn: !!login.token, problem };
}
