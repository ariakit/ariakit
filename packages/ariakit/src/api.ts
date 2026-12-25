import type { z } from "zod";
import type { Client, ErrorAnswer, Result } from "./protocol.ts";
import { CLIENT_HEADER, errorAnswerSchema } from "./protocol.ts";
import { version } from "./version.ts";

const DEFAULT_ORIGIN = "https://next.ariakit.com";

/** Long enough for all files of a version on a slow connection. */
const REQUEST_TIMEOUT = 60_000;

export type Failure = Extract<Result<never>, { ok: false }>;

/** The server refused the token. Only the sign-in can make the data for it. */
export interface TokenFailure {
  ok: false;
  code: "SIGN_IN";
}

/** A result of one request, before the sign-in looked at it. */
export type ApiResult<T> =
  | { ok: true; value: T }
  | Exclude<Failure, { code: "SIGN_IN" }>
  | TokenFailure;

export interface RequestParams {
  client: Client;
  path: string;
  method?: "GET" | "POST" | "DELETE";
  token?: string;
  /** Sent as JSON. */
  body?: Record<string, string>;
  /** In milliseconds. */
  timeout?: number;
}

export interface ApiResponse {
  status: number;
  headers: Headers;
  /** The parsed JSON, or undefined when the text is no JSON. */
  body: unknown;
}

/** The address of the server. A token never goes to another one. */
export function getOrigin() {
  return new URL(process.env.ARIAKIT_URL || DEFAULT_ORIGIN).origin;
}

function getSystemName() {
  if (process.platform === "darwin") return "macOS";
  if (process.platform === "win32") return "Windows";
  if (process.platform === "linux") return "Linux";
  return process.platform;
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return;
  }
}

/** The short name of a network problem, such as `ENOTFOUND`. */
function getReason(error: unknown) {
  if (!(error instanceof Error)) return;
  if (error.name === "TimeoutError") return "no answer in time";
  const { cause } = error;
  if (!(cause instanceof Error)) return;
  if (!("code" in cause)) return;
  return String(cause.code);
}

/** Sends one request. Any answer of the server is `ok`, also an error. */
export async function send({
  client,
  path,
  method = "GET",
  token,
  body,
  timeout = REQUEST_TIMEOUT,
}: RequestParams): Promise<
  { ok: true; value: ApiResponse } | Extract<Failure, { code: "NETWORK" }>
> {
  const origin = getOrigin();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": `ariakit/${version} (${getSystemName()})`,
    [CLIENT_HEADER]: client,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const response = await fetch(new URL(path, origin), {
      method,
      headers,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    const text = await response.text();
    return {
      ok: true,
      value: {
        status: response.status,
        headers: response.headers,
        body: parseBody(text),
      },
    };
  } catch (error) {
    const reason = getReason(error);
    const message = `Cannot reach ${origin}${reason ? ` (${reason})` : ""}.`;
    return { ok: false, code: "NETWORK", message };
  }
}

/** What to say about an answer that this program does not know. */
export function getUnreadable({ status }: ApiResponse) {
  return {
    ok: false,
    code: "SERVER",
    message: `The server sent an answer that this program cannot read (status ${status}).`,
  } as const;
}

type ApiFailure = Extract<ApiResult<never>, { ok: false }>;

function getAnswerFailure(answer: ErrorAnswer): ApiFailure | undefined {
  const { code, message, url, command, names, similar = [], since } = answer;
  if (code === "SIGN_IN") return { ok: false, code };
  if (code === "UPGRADE") {
    if (!command) return;
    return { ok: false, code, message, data: { command } };
  }
  if (code === "PLUS") {
    if (!url) return;
    if (!command) return;
    if (!URL.canParse(url, getOrigin())) return;
    const { href } = new URL(url, getOrigin());
    return { ok: false, code, message, data: { url: href, command } };
  }
  if (code === "NAME") {
    if (!names) return;
    if (!since) {
      return { ok: false, code, message, data: { unknown: names, similar } };
    }
    return {
      ok: false,
      code: "NEEDS_UPDATE",
      message: `Only the version ${since} or a newer one has ${names.join(", ")}.`,
      data: { names, since },
    };
  }
  return { ok: false, code, message };
}

/** Turns an answer that is no success into a result. */
export function getFailure(response: ApiResponse): ApiFailure {
  const answer = errorAnswerSchema.safeParse(response.body);
  const failure = answer.success ? getAnswerFailure(answer.data) : undefined;
  return failure ?? getUnreadable(response);
}

/** Sends one request, and checks the answer with the schema. */
export async function request<T>(
  params: RequestParams,
  schema: z.ZodType<T>,
): Promise<ApiResult<T>> {
  const result = await send(params);
  if (!result.ok) return result;
  const response = result.value;
  if (response.status !== 200) return getFailure(response);
  const answer = schema.safeParse(response.body);
  if (!answer.success) return getUnreadable(response);
  return { ok: true, value: answer.data };
}
