import type {
  CallToolResult,
  InputRequiredResult,
  McpRequestContext,
  ServerContext,
} from "@modelcontextprotocol/server";
import {
  CLIENT_CAPABILITIES_META_KEY,
  isInputRequiredResult,
  McpServer,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { getFileFailure } from "../file-failure.ts";
import type { Project } from "../project.ts";
import type { GetDocs, GetList, Result } from "../protocol.ts";
import { removeControls } from "../terminal.ts";
import { version } from "../version.ts";
import type { AnswerText } from "./answer.ts";
import { addNotice } from "./answer.ts";
import type { ErrorResult, GetErrorTextParams, Tool } from "./error-texts.ts";
import { getErrorText, getUnknownErrorText } from "./error-texts.ts";
import { getToolSchema, listInput, parseInput, readInput } from "./inputs.ts";
import { createSignInWindow } from "./sign-in.ts";
import {
  getListText,
  getReadText,
  INSTRUCTIONS,
  LIST_DESCRIPTION,
  READ_DESCRIPTION,
} from "./texts.ts";

/** The functions that the command line has too. */
export interface ServerParams {
  getList: GetList;
  getDocs: GetDocs;
  readProject: (path: string) => Result<Project>;
  /** The address of the site, for the links to its pages. */
  siteUrl: string;
  /**
   * In milliseconds. How long a call works, with the time in the window. After
   * it, only the check of a sign-in code can go on, for `LOGIN_REQUEST_TIMEOUT`
   * at most. Some editors stop a call after a minute, and the agent then gets
   * no text of ours.
   */
  callTimeout?: number;
  /** In milliseconds. How long a call waits for a click in the window. */
  windowTimeout?: number;
  /** Gets the promise of each call, which ends after all that the call does. */
  onCall?: (call: Promise<unknown>) => void;
}

/**
 * In the new standard, each request says what the editor can do. The library
 * has no type for it.
 */
const windowEnvelopeSchema = z.object({
  [CLIENT_CAPABILITIES_META_KEY]: z.object({
    elicitation: z.object({ url: z.object({}) }),
  }),
});

function getToolResult({ text, isError }: AnswerText): CallToolResult {
  // Only text. Some editors give an agent only `structuredContent`, and others
  // never do.
  return { content: [{ type: "text", text }], ...(isError && { isError }) };
}

type ToolCall = Pick<GetErrorTextParams, "tool" | "project">;

function getFailureResult({ tool, project }: ToolCall, result: ErrorResult) {
  const error = getErrorText({ result, tool, project, now: Date.now() });
  const text = removeControls(addNotice(error, result.notice));
  return getToolResult({ text, isError: true });
}

/** Creates the server of one connection. */
export function createServer(
  {
    getList,
    getDocs,
    readProject,
    siteUrl,
    callTimeout = 45_000,
    windowTimeout = 20_000,
    onCall,
  }: ServerParams,
  { era }: Pick<McpRequestContext, "era">,
) {
  const server = new McpServer(
    { name: "ariakit", title: "Ariakit", version },
    { instructions: INSTRUCTIONS },
  );

  const signInWindow = createSignInWindow({
    isModern: era === "modern",
    timeout: windowTimeout,
    hasWindow: ({ mcpReq }) => {
      if (era === "legacy") {
        return !!server.server.getClientCapabilities()?.elicitation?.url;
      }
      return windowEnvelopeSchema.safeParse(mcpReq.envelope).success;
    },
  });

  interface GetTextParams<T> {
    answer: T;
    project?: Project;
    notice?: string;
  }

  interface RunParams<T> {
    tool: Tool;
    /** The path of the call. */
    project?: string;
    context: ServerContext;
    /** Rejects with the reason of the signal when it aborts. */
    getResult: (signal: AbortSignal) => Promise<Result<T>>;
    getText: (params: GetTextParams<T>) => AnswerText;
  }

  const getAnswer = async <T>({
    tool,
    project,
    context,
    getResult,
    getText,
  }: RunParams<T>): Promise<CallToolResult | InputRequiredResult> => {
    const limit = AbortSignal.timeout(callTimeout);
    // A wrong folder needs no sign-in and no request.
    const found = project == null ? undefined : readProject(project);
    if (found?.ok === false) return getFailureResult({ tool, project }, found);
    const signal = AbortSignal.any([context.mcpReq.signal, limit]);
    const getResultInTime = async (): Promise<Result<T>> => {
      try {
        return await getResult(signal);
      } catch (error) {
        if (error !== limit.reason) throw error;
        const message = `Cannot reach ${siteUrl} (no answer in time).`;
        return { ok: false, code: "NETWORK", message };
      }
    };
    const result = await signInWindow.run({
      context,
      signal,
      getResult: getResultInTime,
    });
    if (isInputRequiredResult(result)) return result;
    if (!result.ok) return getFailureResult({ tool, project }, result);
    const { value: answer, notice } = result;
    return getToolResult(getText({ answer, project: found?.value, notice }));
  };

  const getSafeAnswer = async <T>(params: RunParams<T>) => {
    try {
      return await getAnswer(params);
    } catch (error) {
      // Nobody reads the answer to a call that the editor stopped.
      if (params.context.mcpReq.signal.aborted) throw error;
      // Such as a login file that nobody can write.
      const failure = getFileFailure(error);
      if (failure) return getFailureResult(params, failure);
      console.error(error);
      const text = removeControls(getUnknownErrorText(error));
      return getToolResult({ text, isError: true });
    }
  };

  const run = <T>(params: RunParams<T>) => {
    const call = getSafeAnswer(params);
    onCall?.(call);
    return call;
  };

  server.registerTool(
    "list",
    {
      title: "List Ariakit examples and components",
      description: LIST_DESCRIPTION,
      inputSchema: getToolSchema(listInput),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args, context) => {
      const input = parseInput(listInput, args);
      if (!input.ok) return getToolResult({ text: input.text, isError: true });
      const { group, project } = input.value;
      return run({
        tool: "list",
        project,
        context,
        getResult: (signal) =>
          getList({ client: "mcp", group, project, signal }),
        getText: (params) => ({ text: getListText({ ...params, group }) }),
      });
    },
  );

  server.registerTool(
    "read",
    {
      title: "Read an Ariakit example or component",
      description: READ_DESCRIPTION,
      inputSchema: getToolSchema(readInput),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args, context) => {
      const input = parseInput(readInput, args);
      if (!input.ok) return getToolResult({ text: input.text, isError: true });
      const { name, part, page, project } = input.value;
      return run({
        tool: "read",
        project,
        context,
        getResult: (signal) =>
          getDocs({ client: "mcp", name, project, signal }),
        getText: (params) => getReadText({ ...params, part, page, siteUrl }),
      });
    },
  );

  return server;
}
