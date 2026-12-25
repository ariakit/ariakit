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
  ListAnswer,
  SessionAnswer,
} from "ariakit/protocol";
import {
  BETA_NOTICE,
  CLIENT_HEADER,
  clientSchema,
  MAX_REQUESTS_PER_MINUTE,
  serverCodes,
} from "ariakit/protocol";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { CLI_PACKAGE, getCliCommand } from "./cli.ts";
import { logError } from "./log-error.ts";
import { hasPlus } from "./plus.ts";
import { privateJson } from "./private-route.ts";
import type { AnswerParams } from "./program-answers.ts";
import {
  getDocsAnswer,
  getFilesAnswer,
  getListAnswer,
  getNamesAnswer,
} from "./program-answers.ts";
import { ProgramError } from "./program-error.ts";
import { countRequest } from "./program-limit.ts";
import { endProgram, getProgramUser } from "./program-user.ts";
import {
  isCliPublic,
  isOlderProgram,
  mcpNeedsPlus,
  OLDEST_PROGRAM,
} from "./program.ts";
import type { VersionStore } from "./versions.ts";

/** The path of all addresses for programs. */
const API_PATH = "/api/cli/v1/";

export interface ProgramApi {
  database: BaseSQLiteDatabase<"async", unknown>;
  store: VersionStore;
  /** A test can change the constant of `program.ts`. */
  isPublic?: boolean;
  /** A test can change the constant of `program.ts`. */
  needsPlusForMCP?: boolean;
}

function getVersionAnswer(
  address: string,
  params: AnswerParams,
): Promise<ListAnswer | DocsAnswer | FilesAnswer> {
  switch (address) {
    case `GET ${API_PATH}list`:
      return getListAnswer(params);
    case `GET ${API_PATH}docs`:
      return getDocsAnswer(params);
    case `GET ${API_PATH}files`:
      return getFilesAnswer(params);
  }
  const message = `There is no address ${address}`;
  throw new ProgramError({ code: "REQUEST", message });
}

/** The checks have the order of `serverCodes`. */
async function getAnswer(
  request: Request,
  { database, store, needsPlusForMCP = mcpNeedsPlus }: ProgramApi,
): Promise<ListAnswer | DocsAnswer | FilesAnswer | SessionAnswer> {
  if (isOlderProgram(request.headers.get("user-agent"), OLDEST_PROGRAM)) {
    throw new ProgramError({
      code: "UPGRADE",
      message: "This version of ariakit is too old.",
      command: `npx ${CLI_PACKAGE}`,
    });
  }
  const user = await getProgramUser(database, request);
  if (!user) {
    const message = "Sign in to your Ariakit account.";
    throw new ProgramError({ code: "SIGN_IN", message });
  }
  const seconds = await countRequest(database, user.id);
  if (seconds) {
    const message = `Your account can make ${MAX_REQUESTS_PER_MINUTE} requests in a minute.`;
    const headers = { "retry-after": `${seconds}` };
    throw new ProgramError({ code: "LIMIT", message }, headers);
  }
  const client = clientSchema.safeParse(request.headers.get(CLIENT_HEADER));
  if (!client.success) {
    const message = `The header ${CLIENT_HEADER} is missing.`;
    throw new ProgramError({ code: "REQUEST", message });
  }
  const { pathname, searchParams: search } = new URL(request.url);
  const address = `${request.method} ${pathname}`;
  const askPlus = () => hasPlus(database, user.id);
  if (address === `GET ${API_PATH}session`) {
    return { email: user.email, plus: await askPlus() };
  }
  const params = { store, search, hasPlus: askPlus };
  const answer = await getVersionAnswer(address, params);
  if (client.data === "cli") return answer;
  if (!needsPlusForMCP) return { ...answer, notice: BETA_NOTICE };
  // After the answer, because all other errors come first.
  if (await askPlus()) return answer;
  throw new ProgramError({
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
export async function answerProgram(request: Request, api: ProgramApi) {
  const address = `${request.method} ${new URL(request.url).pathname}`;
  try {
    // This has no checks, so a person can always sign out.
    if (address === `DELETE ${API_PATH}session`) {
      await endProgram(api.database, request);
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
    return privateJson(await getAnswer(request, api));
  } catch (error) {
    if (error instanceof ProgramError) {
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
