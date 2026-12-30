// Answers the requests of the program inside its own process, as the site does.
// So there is no port, and two checkouts can never reach each other.
import { setTimeout as wait } from "node:timers/promises";
import type { ErrorAnswer } from "ariakit/protocol";
import { CLIENT_HEADER, serverCodes } from "ariakit/protocol";
import {
  getDocsAnswer,
  getFilesAnswer,
  getGuideAnswer,
  getListAnswer,
  getModelText,
} from "../../../../app/src/lib/cli-answers.ts";
import type { AnswerParams } from "../../../../app/src/lib/cli-answers.ts";
import { CliError } from "../../../../app/src/lib/cli-error.ts";
import { programCommand } from "./program-command.ts";
import type { LocalStore } from "./versions.ts";

/** In milliseconds. The MCP server gives up on a call after 45 seconds. */
const BUILD_TIMEOUT = 30_000;

export interface LocalApi {
  store: LocalStore;
  /** The last line of each answer. */
  notice: string;
  /** In milliseconds. A test can change it. */
  buildTimeout?: number;
}

/** An editor waits for the answer, so a slow build says that it is not done. */
async function prepareFor(client: string | null, api: LocalApi) {
  const version = api.store.prepare();
  if (client !== "mcp") return version;
  const timeout = wait(api.buildTimeout ?? BUILD_TIMEOUT, null, { ref: false });
  const id = await Promise.race([version, timeout]);
  if (id) return id;
  // A later call gets the error of the build.
  version.catch(() => {});
  const message = "This checkout is still building its files.";
  throw new CliError({ code: "LIMIT", message });
}

async function getAnswer(request: Request, api: LocalApi) {
  const { pathname, searchParams: search } = new URL(request.url);
  const getAnswers = {
    list: getListAnswer,
    docs: getDocsAnswer,
    files: getFilesAnswer,
    guide: getGuideAnswer,
    model: getModelText,
  };
  const [, name = ""] = pathname.match(/^\/api\/cli\/v1\/(\w+)$/) ?? [];
  if (name === "session") {
    return { email: "nobody (the local version needs no account)", plus: true };
  }
  if (!Object.hasOwn(getAnswers, name)) {
    const message = `The local version has no ${pathname}.`;
    throw new CliError({ code: "REQUEST", message });
  }
  await prepareFor(request.headers.get(CLIENT_HEADER), api);
  const params: AnswerParams = {
    store: api.store,
    search,
    hasPlus: async () => true,
  };
  // `hasOwn` does not narrow the name.
  const answer = await getAnswers[name as keyof typeof getAnswers](params);
  if (answer instanceof ReadableStream) return answer;
  if (answer.version === answer.latest) {
    return { ...answer, notice: api.notice };
  }
  // As with the published program, a project keeps its version.
  const notice = `${api.notice} The project still has an older version of this checkout. To get the newest one, run: ${programCommand} update --cwd <project>`;
  return { ...answer, notice };
}

/** Says more than the site when a project has a version that is not here. */
function getErrorAnswer({ answer }: CliError): ErrorAnswer {
  if (answer.code !== "VERSION") return answer;
  const message = `${answer.message} It comes from another checkout, or it is too old. Use a new project for this one.`;
  return { ...answer, message };
}

/** For the program and for an editor, when the source is broken. */
export function getBuildFailure(error: unknown) {
  const reason = error instanceof Error ? error.message : String(error);
  const message = `This checkout cannot build its files: ${reason}`;
  return { code: "SERVER", message } as const;
}

/** Answers one request of the program. */
export async function answerLocally(request: Request, api: LocalApi) {
  try {
    if (request.method === "DELETE") return new Response(null, { status: 204 });
    const answer = await getAnswer(request, api);
    return answer instanceof ReadableStream
      ? new Response(answer)
      : Response.json(answer);
  } catch (error) {
    if (error instanceof CliError) {
      const answer = getErrorAnswer(error);
      return Response.json(answer, { status: serverCodes[answer.code] });
    }
    return Response.json(getBuildFailure(error), {
      status: serverCodes.SERVER,
    });
  }
}

/**
 * Answers all requests to this origin. A request that this does not know fails,
 * so nothing ever reaches the real site.
 */
export function replaceFetch(origin: string, api: LocalApi) {
  const { fetch } = globalThis;
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    if (new URL(request.url).origin !== origin) return fetch(request);
    const { signal } = request;
    signal.throwIfAborted();
    const aborted = Promise.withResolvers<never>();
    const abort = () => aborted.reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    return Promise.race([answerLocally(request, api), aborted.promise]);
  };
}
