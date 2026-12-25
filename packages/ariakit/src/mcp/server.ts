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
import type { GetDocs, GetList, ProjectConfig, Result } from "../protocol.ts";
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
  /** Null when the project has no `ariakit.json`. */
  readConfig: (project: string) => Result<ProjectConfig | null>;
  /** The address of the site, for the links to its pages. */
  siteUrl: string;
  /**
   * In milliseconds. How long a call works, without the time in the window.
   * Some editors stop a call after a minute, and the agent then gets no text of
   * ours.
   */
  callTimeout?: number;
  /** In milliseconds. How long a call waits for a click in the window. */
  windowTimeout?: number;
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
  const text = getErrorText({ result, tool, project, now: Date.now() });
  return getToolResult({ text: addNotice(text, result.notice), isError: true });
}

/** Creates the server of one connection. */
export function createServer(
  {
    getList,
    getDocs,
    readConfig,
    siteUrl,
    callTimeout = 45_000,
    windowTimeout = 20_000,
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

  interface RunParams<T> {
    tool: Tool;
    project?: string;
    context: ServerContext;
    /** Rejects with the reason of the signal when it aborts. */
    getResult: (signal: AbortSignal) => Promise<Result<T>>;
    getText: (value: T, notice?: string) => AnswerText;
  }

  const getAnswer = async <T>({
    tool,
    project,
    context,
    getResult,
    getText,
  }: RunParams<T>): Promise<CallToolResult | InputRequiredResult> => {
    const { signal } = context.mcpReq;
    let timeLeft = callTimeout;
    // The window can come between two of these.
    const getResultInTime = async (): Promise<Result<T>> => {
      const start = performance.now();
      const limit = AbortSignal.timeout(Math.max(0, Math.round(timeLeft)));
      try {
        return await getResult(AbortSignal.any([signal, limit]));
      } catch (error) {
        if (error !== limit.reason) throw error;
        const message = `Cannot reach ${siteUrl} (no answer in time).`;
        return { ok: false, code: "NETWORK", message };
      } finally {
        timeLeft -= performance.now() - start;
      }
    };
    const result = await signInWindow.run(context, getResultInTime);
    if (isInputRequiredResult(result)) return result;
    if (result.ok) return getToolResult(getText(result.value, result.notice));
    return getFailureResult({ tool, project }, result);
  };

  /** The shared functions answered with a broken `ariakit.json` already. */
  const getConfig = (project?: string) => {
    const config = project ? readConfig(project) : null;
    return config?.ok ? config.value : null;
  };

  const run = async <T>(params: RunParams<T>) => {
    try {
      return await getAnswer(params);
    } catch (error) {
      // Nobody reads the answer to a call that the editor stopped.
      if (params.context.mcpReq.signal.aborted) throw error;
      // Such as a login file that nobody can write.
      const failure = getFileFailure(error);
      if (failure) return getFailureResult(params, failure);
      console.error(error);
      return getToolResult({ text: getUnknownErrorText(error), isError: true });
    }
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
        getText: (answer, notice) => {
          const config = getConfig(project);
          return {
            text: getListText({ answer, group, project, config, notice }),
          };
        },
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
        getText: (answer, notice) =>
          getReadText({
            answer,
            part,
            page,
            project,
            config: getConfig(project),
            siteUrl,
            notice,
          }),
      });
    },
  );

  return server;
}
