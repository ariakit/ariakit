/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ErrorAnswer, ServerCode, SessionAnswer } from "ariakit/protocol";
import { CLIENT_HEADER, clientSchema, serverCodes } from "ariakit/protocol";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { logError } from "./log-error.ts";
import { hasPlus } from "./plus.ts";
import { privateJson } from "./private-route.ts";
import { endProgram, getProgramUser } from "./program-user.ts";

/** The path of all addresses for programs. */
const API_PATH = "/api/cli/v1/";

export interface ProgramApi {
  database: BaseSQLiteDatabase<"async", unknown>;
}

/** Ends a request with an error of the contract. */
class ApiError extends Error {
  readonly answer: ErrorAnswer;

  constructor(code: ServerCode, message: string) {
    super(message);
    this.answer = { code, message };
  }
}

/** The checks have the order of `serverCodes`. */
async function getAnswer(
  request: Request,
  { database }: ProgramApi,
): Promise<SessionAnswer> {
  const user = await getProgramUser(database, request);
  if (!user) {
    throw new ApiError("SIGN_IN", "Sign in to your Ariakit account.");
  }
  const client = clientSchema.safeParse(request.headers.get(CLIENT_HEADER));
  if (!client.success) {
    throw new ApiError("REQUEST", `The header ${CLIENT_HEADER} is missing.`);
  }
  const { pathname } = new URL(request.url);
  if (request.method === "GET" && pathname === `${API_PATH}session`) {
    return { email: user.email, plus: await hasPlus(database, user.id) };
  }
  const address = `${request.method} ${pathname}`;
  throw new ApiError("REQUEST", `There is no address ${address}`);
}

/**
 * Answers a program such as `ariakit`. `ariakit/protocol` has the addresses,
 * the answers, and the errors.
 */
export async function answerProgram(request: Request, api: ProgramApi) {
  const { pathname } = new URL(request.url);
  try {
    // This has no checks, so a person can always sign out.
    if (request.method === "DELETE" && pathname === `${API_PATH}session`) {
      await endProgram(api.database, request);
      return new Response(null, { status: 204 });
    }
    return privateJson(await getAnswer(request, api));
  } catch (error) {
    if (error instanceof ApiError) {
      const { answer } = error;
      return privateJson(answer, { status: serverCodes[answer.code] });
    }
    logError(`${request.method} ${pathname}:`, error);
    const answer: ErrorAnswer = {
      code: "SERVER",
      message: "Something went wrong on our side.",
    };
    return privateJson(answer, { status: serverCodes.SERVER });
  }
}
