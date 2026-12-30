import type { z } from "zod";
import type { Client, ErrorAnswer, Result } from "./protocol.ts";
import { CLIENT_HEADER, errorAnswerSchema } from "./protocol.ts";
import { version } from "./version.ts";

const DEFAULT_ORIGIN = "https://next.ariakit.com";

/** Long enough for the model of our components on a slow connection. */
const REQUEST_TIMEOUT = 60_000;

/** The largest answer is the model of our components, with about 4 MB. */
const MAX_ANSWER_SIZE = 30_000_000;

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
  /** When it aborts, the promise rejects with its reason. */
  signal?: AbortSignal;
}

export interface ApiResponse {
  status: number;
  headers: Headers;
  /** Empty when the text is too long. */
  text: string;
  /** The parsed JSON, or undefined when the text is no JSON. */
  body: unknown;
}

/**
 * Undefined for everything that no browser opens as a page. `blob:` and others
 * can have the origin of a site too.
 */
export function parseWebAddress(text: string, base?: string) {
  if (!URL.canParse(text, base)) return;
  const url = new URL(text, base);
  const isWebAddress = url.protocol === "https:" || url.protocol === "http:";
  return isWebAddress ? url : undefined;
}

const localHosts = ["localhost", "127.0.0.1", "[::1]"];

/** Without encryption, everybody in the network could read the token. */
function isSafe({ protocol, hostname }: URL) {
  return protocol === "https:" || localHosts.includes(hostname);
}

/** The address of the server. A token never goes to another one. */
export function getOrigin() {
  const url = parseWebAddress(process.env.ARIAKIT_URL || DEFAULT_ORIGIN);
  if (!url || !isSafe(url)) {
    throw new Error(
      "ARIAKIT_URL must start with https://. For a server on this computer, http://localhost works too.",
    );
  }
  return url.origin;
}

/** The address of the accounts. Both addresses of the site have the same. */
export function getAccountOrigin(origin = getOrigin()) {
  if (origin === "https://next.ariakit.com") return "https://ariakit.com";
  return origin;
}

function getSystemName() {
  if (process.platform === "darwin") return "macOS";
  if (process.platform === "win32") return "Windows";
  if (process.platform === "linux") return "Linux";
  return process.platform;
}

async function readText({ body }: Response) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body ?? []) {
    size += chunk.length;
    if (size > MAX_ANSWER_SIZE) return "";
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

function parseText(text: string): unknown {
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
  signal,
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
  const limit = AbortSignal.timeout(timeout);
  try {
    const response = await fetch(new URL(path, origin), {
      method,
      headers,
      body: body && JSON.stringify(body),
      signal: signal ? AbortSignal.any([limit, signal]) : limit,
    });
    const { status, headers: answerHeaders } = response;
    const text = await readText(response);
    return {
      ok: true,
      value: { status, headers: answerHeaders, text, body: parseText(text) },
    };
  } catch (error) {
    // Somebody stopped the request, so this is no problem of the network.
    signal?.throwIfAborted();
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
    message: `Cannot read the answer of the server (status ${status}).`,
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
    const address = parseWebAddress(url, getOrigin());
    if (!address) return;
    const data = { url: address.href, command };
    return { ok: false, code, message, data };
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
