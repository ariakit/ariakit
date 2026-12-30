import { z } from "zod";
import {
  getAccountOrigin,
  getUnreadable,
  parseWebAddress,
  request,
  send,
} from "./api.ts";
import type { ApiResponse, ApiResult, Failure } from "./api.ts";
import {
  LOGIN_REQUEST_TIMEOUT,
  lockLogin,
  readLogin,
  writeLogin,
} from "./login-file.ts";
import type {
  Client,
  ContinueSignIn,
  PendingSignIn,
  Result,
} from "./protocol.ts";
import {
  CLIENT_ID,
  deviceCodeAnswerSchema,
  deviceTokenAnswerSchema,
  deviceTokenErrorSchema,
  sessionAnswerSchema,
} from "./protocol.ts";

const GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";

/**
 * The longest time until the next check. A longer one in the login file means
 * that the clock of the computer was wrong when this program saved it.
 */
const MAX_CHECK_DELAY = 2 * 60 * 1000;

/** What `slow_down` adds to the interval, in seconds, by RFC 8628. */
const SLOW_DOWN = 5;

/** Who asks the server, and what stops the requests. */
export interface Caller {
  client: Client;
  signal?: AbortSignal;
}

const limitSchema = z.object({ message: z.string() });

/**
 * The library that signs people in has its own answer for too many requests.
 */
function getRetryAfter({ status, headers }: ApiResponse) {
  if (status !== 429) return;
  return Number(headers.get("X-Retry-After")) || SLOW_DOWN;
}

function getDeviceFailure(response: ApiResponse): Failure {
  const limit = limitSchema.safeParse(response.body);
  const seconds = getRetryAfter(response);
  if (limit.success && seconds) {
    const message = `Too many sign-ins. Try again in ${seconds} seconds.`;
    return { ok: false, code: "LIMIT", message };
  }
  return getUnreadable(response);
}

function getWaiting(
  { userCode, url, expiresAt }: PendingSignIn,
  message: string,
): Failure {
  const data = { userCode, url, expiresAt };
  return { ok: false, code: "SIGN_IN", message, data };
}

type SignInStep = { ok: true; token: string } | Failure;

interface SavePendingParams {
  pending: PendingSignIn;
  message: string;
  /** A token that the server refused. */
  refusedToken?: string;
}

/**
 * Saves an open sign-in. When another process finished it in the meantime, the
 * login file has a new token. Then the result is this token, and the file stays
 * as it is. This is only possible when one of them did not get the lock.
 */
function savePending({
  pending,
  message,
  refusedToken,
}: SavePendingParams): SignInStep {
  const { token } = readLogin();
  if (token && token !== refusedToken) return { ok: true, token };
  writeLogin({ pending });
  return getWaiting(pending, message);
}

/** The link of the sign-in, or undefined when it goes to another site. */
function getSignInUrl(text: string) {
  const url = parseWebAddress(text);
  if (!url) return;
  if (getAccountOrigin(url.origin) !== getAccountOrigin()) return;
  return url.href;
}

/** Starts a sign-in with a new code. */
async function startSignIn(
  caller: Caller,
  message: string,
  refusedToken?: string,
): Promise<SignInStep> {
  const result = await send({
    ...caller,
    path: "/api/auth/device/code",
    method: "POST",
    body: { client_id: CLIENT_ID },
    timeout: LOGIN_REQUEST_TIMEOUT,
  });
  if (!result.ok) return result;
  const response = result.value;
  if (response.status !== 200) return getDeviceFailure(response);
  const answer = deviceCodeAnswerSchema.safeParse(response.body);
  if (!answer.success) return getUnreadable(response);
  const { device_code, user_code, expires_in, interval } = answer.data;
  // A person reads it in a terminal, and an agent repeats it.
  if (!/^[A-Z0-9]+$/.test(user_code)) return getUnreadable(response);
  const url = getSignInUrl(answer.data.verification_uri_complete);
  if (!url) {
    const message = "The server sent a sign-in link to another site.";
    return { ok: false, code: "SERVER", message };
  }
  const now = Date.now();
  const pending: PendingSignIn = {
    deviceCode: device_code,
    userCode: user_code,
    url,
    expiresAt: now + expires_in * 1000,
    interval,
    nextCheckAt: now + interval * 1000,
  };
  return savePending({ pending, message, refusedToken });
}

/** Asks one time if the person allowed the code. */
async function checkSignIn(
  caller: Caller,
  pending: PendingSignIn,
): Promise<SignInStep> {
  const { userCode, deviceCode, interval } = pending;
  const oldCode = `The code ${userCode} is too old, so there is a new one.`;
  if (Date.now() >= pending.expiresAt) return startSignIn(caller, oldCode);

  const waitAgain = (
    interval: number,
    seconds = interval,
    message = `Nobody allowed the code ${userCode} yet.`,
  ) => {
    const delay = Math.min(seconds * 1000, MAX_CHECK_DELAY);
    const nextCheckAt = Date.now() + delay;
    return savePending({
      pending: { ...pending, interval, nextCheckAt },
      message,
    });
  };

  // This request gets no signal. A code works only one time, so without the
  // answer, the login is lost, and the person must sign in again.
  const result = await send({
    client: caller.client,
    path: "/api/auth/device/token",
    method: "POST",
    body: {
      grant_type: GRANT_TYPE,
      device_code: deviceCode,
      client_id: CLIENT_ID,
    },
    timeout: LOGIN_REQUEST_TIMEOUT,
  });
  if (!result.ok) {
    // RFC 8628 asks for fewer checks after a timeout.
    const step = waitAgain(interval, interval + SLOW_DOWN);
    return step.ok ? step : result;
  }
  const response = result.value;
  if (response.status === 200) {
    const answer = deviceTokenAnswerSchema.safeParse(response.body);
    if (!answer.success) return getUnreadable(response);
    const token = answer.data.access_token;
    writeLogin({ token });
    return { ok: true, token };
  }

  const { status } = response;
  if (status >= 500) {
    // Such as during a deployment. The code is still open.
    const message = `The server could not check the code ${userCode} (status ${status}).`;
    return waitAgain(interval, interval + SLOW_DOWN, message);
  }
  const retryAfter = getRetryAfter(response);
  if (retryAfter) return waitAgain(interval, Math.max(retryAfter, interval));
  const answer = deviceTokenErrorSchema.safeParse(response.body);
  switch (answer.data?.error) {
    case "authorization_pending":
      return waitAgain(interval);
    case "slow_down":
      return waitAgain(interval + SLOW_DOWN);
    case "access_denied":
      return startSignIn(
        caller,
        `Somebody refused the code ${userCode}, so there is a new one.`,
      );
    case "expired_token":
    case "invalid_grant": {
      // A code works only one time. Another process can have the token already.
      const { token } = readLogin();
      if (token) return { ok: true, token };
      return startSignIn(caller, oldCode);
    }
    default:
      return getDeviceFailure(response);
  }
}

function isTooEarly({ nextCheckAt, expiresAt }: PendingSignIn) {
  const delay = Math.min(nextCheckAt, expiresAt) - Date.now();
  return delay > 0 && delay <= MAX_CHECK_DELAY;
}

/**
 * Returns the saved token. Without one, or when the server refused it, it
 * checks the open sign-in one time, or starts one.
 *
 * The command line and the MCP server share the login file, and an agent can
 * run two commands at once. A code works only one time, and a second code would
 * make the first one useless. So only one process at a time asks for them.
 */
async function getToken(
  caller: Caller,
  refusedToken?: string,
): Promise<Result<string>> {
  const findLogin = (): Result<string> | undefined => {
    const { token, pending } = readLogin();
    if (token && token !== refusedToken) return { ok: true, value: token };
    if (token) return;
    if (!pending) return;
    if (!isTooEarly(pending)) return;
    return getWaiting(
      pending,
      `Nobody allowed the code ${pending.userCode} yet.`,
    );
  };

  const takeStep = () => {
    const { token, pending } = readLogin();
    if (token) {
      const message = "Your login ended, so sign in again.";
      return startSignIn(caller, message, token);
    }
    if (pending) return checkSignIn(caller, pending);
    return startSignIn(caller, "You are not signed in.");
  };

  // A home folder that nobody can write to is no problem for this part.
  const login = findLogin();
  if (login) return login;

  // Without the lock, two processes can get two codes. That is better than no
  // sign-in at all.
  await using _lock = await lockLogin(caller.signal);
  // Another process can have changed the file while this one waited.
  const newLogin = findLogin();
  if (newLogin) return newLogin;
  const step = await takeStep();
  return step.ok ? { ok: true, value: step.token } : step;
}

/**
 * Runs a request with the login of the person. The request itself checks the
 * login, so a call with a login makes only one. When the server refuses it, or
 * without one, it starts the sign-in.
 *
 * When the signal aborts, the promise rejects with its reason. Only the check
 * of a code goes on, and its result can still come.
 */
export async function requestWithLogin<T>(
  caller: Caller,
  run: (token: string) => Promise<ApiResult<T>>,
): Promise<Result<T>> {
  let refusedToken: string | undefined;
  // After a refused login, another process can have a new one already.
  for (let i = 0; i < 2; i++) {
    const token = await getToken(caller, refusedToken);
    if (!token.ok) return token;
    const result = await run(token.value);
    if (result.ok) return result;
    if (result.code !== "SIGN_IN") return result;
    refusedToken = token.value;
  }
  const message = "The server refused a login that it just gave.";
  return { ok: false, code: "SERVER", message };
}

export async function continueSignIn(
  client: Client,
  signal?: AbortSignal,
): ReturnType<ContinueSignIn> {
  return requestWithLogin({ client, signal }, (token) =>
    request(
      {
        client,
        signal,
        path: "/api/cli/v1/session",
        token,
        timeout: LOGIN_REQUEST_TIMEOUT,
      },
      sessionAnswerSchema,
    ),
  );
}
