/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type {
  DocsAnswer,
  ErrorAnswer,
  FilesAnswer,
  GuideAnswer,
  ListAnswer,
  SessionAnswer,
} from "ariakit/protocol";
import {
  CLIENT_HEADER,
  clientSchema,
  MAX_REQUESTS_PER_MINUTE,
  serverCodes,
} from "ariakit/protocol";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { AnswerParams } from "./cli-answers.ts";
import {
  getDocsAnswer,
  getFilesAnswer,
  getGuideAnswer,
  getListAnswer,
  getModelText,
  getNamesAnswer,
} from "./cli-answers.ts";
import { CliError } from "./cli-error.ts";
import { countRequest } from "./cli-limit.ts";
import { endCliSession, getCliUser } from "./cli-user.ts";
import { getCliCommand, isCliPublic } from "./cli.ts";
import { logError } from "./log-error.ts";
import { hasPlus } from "./plus.ts";
import { privateJson, privateJsonStream } from "./private-route.ts";
import type { VersionStore } from "./versions.ts";

/** The path of all addresses for programs. */
const API_PATH = "/api/cli/v1/";

export interface CliApi {
  database: BaseSQLiteDatabase<"async", unknown>;
  store: VersionStore;
  /** A test can change the constant of `cli.ts`. */
  isPublic?: boolean;
}

type VersionAnswer =
  | ListAnswer
  | DocsAnswer
  | FilesAnswer
  | GuideAnswer
  /** The text of a model. */
  | ReadableStream;

function getVersionAnswer(
  address: string,
  params: AnswerParams,
): Promise<VersionAnswer> {
  switch (address) {
    case `GET ${API_PATH}list`:
      return getListAnswer(params);
    case `GET ${API_PATH}docs`:
      return getDocsAnswer(params);
    case `GET ${API_PATH}files`:
      return getFilesAnswer(params);
    case `GET ${API_PATH}guide`:
      return getGuideAnswer(params);
    case `GET ${API_PATH}model`:
      return getModelText(params);
  }
  const message = `There is no address ${address}`;
  throw new CliError({ code: "REQUEST", message });
}

/** The checks have the order of `serverCodes`, which names the exceptions. */
async function getAnswer(
  request: Request,
  { database, store }: CliApi,
): Promise<VersionAnswer | SessionAnswer> {
  const user = await getCliUser(database, request);
  if (!user) {
    const message = "Sign in to your Ariakit account.";
    throw new CliError({ code: "SIGN_IN", message });
  }
  const seconds = await countRequest(database, user.id);
  if (seconds) {
    const message = `Your account can make ${MAX_REQUESTS_PER_MINUTE} requests in a minute.`;
    const headers = { "retry-after": `${seconds}` };
    throw new CliError({ code: "LIMIT", message }, headers);
  }
  const client = clientSchema.safeParse(request.headers.get(CLIENT_HEADER));
  if (!client.success) {
    const message = `The header ${CLIENT_HEADER} is missing.`;
    throw new CliError({ code: "REQUEST", message });
  }
  const { pathname, searchParams: search } = new URL(request.url);
  const address = `${request.method} ${pathname}`;
  // The files and the MCP server can both ask in the same request.
  let plus: Promise<boolean> | undefined;
  const askPlus = () => {
    plus ??= hasPlus(database, user.id);
    return plus;
  };
  if (address === `GET ${API_PATH}session`) {
    return { email: user.email, plus: await askPlus() };
  }
  const params = { store, search, hasPlus: askPlus };
  const answer = await getVersionAnswer(address, params);
  if (client.data === "cli") return answer;
  // After the answer, because all other errors come first.
  if (await askPlus()) return answer;
  throw new CliError({
    code: "PLUS",
    message: "The MCP server needs Ariakit Plus.",
    url: "/plus",
    command: getCliCommand("list"),
  });
}

/**
 * Answers a program such as `ariakit`. `ariakit/protocol` has the addresses,
 * the answers, and the errors.
 */
export async function answerCli(request: Request, api: CliApi) {
  const address = `${request.method} ${new URL(request.url).pathname}`;
  try {
    // This has no checks, so a person can always sign out.
    if (address === `DELETE ${API_PATH}session`) {
      await endCliSession(api.database, request);
      return new Response(null, { status: 204 });
    }
    // Not for a program, but for the site and for a release.
    if (address === `GET ${API_PATH}names`) {
      const { isPublic = isCliPublic, store } = api;
      const answer = await getNamesAnswer(store);
      const names = isPublic ? answer.names : {};
      const headers = { "cache-control": "public, max-age=300" };
      return Response.json({ ...answer, names }, { headers });
    }
    const answer = await getAnswer(request, api);
    return answer instanceof ReadableStream
      ? privateJsonStream(answer)
      : privateJson(answer);
  } catch (error) {
    if (error instanceof CliError) {
      const { answer, headers } = error;
      return privateJson(answer, {
        status: serverCodes[answer.code],
        headers,
      });
    }
    logError(`${address}:`, error);
    const answer: ErrorAnswer = {
      code: "SERVER",
      message: "Something went wrong on our side.",
    };
    return privateJson(answer, { status: serverCodes.SERVER });
  }
}
