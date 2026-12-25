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
import type { Failure } from "../api.ts";
import { readConfig } from "../config.ts";
import { getFileFailure } from "../file-failure.ts";
import type { Project } from "../project.ts";
import type {
  ChangeProject,
  GetDocs,
  GetList,
  PlanAdd,
  ProjectConfig,
  Result,
} from "../protocol.ts";
import { removeControls } from "../terminal.ts";
import { version } from "../version.ts";
import type { AnswerText } from "./answer.ts";
import { addNotice } from "./answer.ts";
import { ADD_DESCRIPTION, getAddCommand, getAddText } from "./change-texts.ts";
import type { GetErrorTextParams, Tool } from "./error-texts.ts";
import {
  FIRST_ADD_TEXT,
  getErrorText,
  getTimeoutText,
  getUnknownErrorText,
} from "./error-texts.ts";
import {
  addInput,
  getToolSchema,
  listInput,
  parseInput,
  readInput,
} from "./inputs.ts";
import { createSignInWindow } from "./sign-in.ts";
import {
  getListText,
  getReadText,
  INSTRUCTIONS,
  LIST_DESCRIPTION,
  READ_DESCRIPTION,
} from "./texts.ts";
import type { VersionProject } from "./texts.ts";

/** The functions that the command line has too. */
export interface ServerParams {
  getList: GetList;
  getDocs: GetDocs;
  readProject: (path: string, client: "mcp") => Result<Project>;
  planAdd: PlanAdd;
  changeProject: ChangeProject;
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
  /**
   * Gets each promise that the server waits for before it ends: each call, and
   * each plan, which can go on after its call.
   */
  onCall?: (promise: Promise<unknown>) => void;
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

type ToolCall = Omit<GetErrorTextParams, "result" | "now">;

function getFailureResult(call: ToolCall, result: Failure) {
  const { tool, project, isFirstAdd } = call;
  const now = Date.now();
  const error = getErrorText({ result, tool, project, isFirstAdd, now });
  const text = removeControls(addNotice(error, result.notice));
  return getToolResult({ text, isError: true });
}

/** Creates the server of one connection. */
export function createServer(
  {
    getList,
    getDocs,
    readProject,
    planAdd,
    changeProject,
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
    project?: VersionProject;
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
    /**
     * The settings of the project. A tool that only reads needs nothing else,
     * so the docs never fail because of a project. A wrong one needs no sign-in
     * and no request.
     */
    getConfig?: (project: string) => Result<ProjectConfig | null>;
    /** Says which inputs are missing in a project with these settings. */
    getProblem?: (config: ProjectConfig | null) => string | undefined;
    /** Does the same in the terminal. Only for a tool that changes files. */
    command?: string;
  }

  const getAnswer = async <T>({
    tool,
    project,
    context,
    getResult,
    getText,
    getConfig = readConfig,
    getProblem,
    command,
  }: RunParams<T>): Promise<CallToolResult | InputRequiredResult> => {
    const limit = AbortSignal.timeout(callTimeout);
    let found: VersionProject | undefined;
    if (project != null) {
      const config = getConfig(project);
      if (!config.ok) return getFailureResult({ tool, project }, config);
      const problem = getProblem?.(config.value);
      if (problem) return getToolResult({ text: problem, isError: true });
      found = { path: project, config: config.value };
    }
    const signal = AbortSignal.any([context.mcpReq.signal, limit]);
    let result: Result<T> | InputRequiredResult;
    try {
      result = await signInWindow.run({
        context,
        signal,
        getResult: () => getResult(signal),
      });
    } catch (error) {
      if (error !== limit.reason) throw error;
      const text = removeControls(getTimeoutText({ siteUrl, command }));
      return getToolResult({ text, isError: true });
    }
    if (isInputRequiredResult(result)) return result;
    if (!result.ok) {
      // Another call of `add` can write the settings while this one waits.
      const config = project == null ? undefined : getConfig(project);
      const isFirstAdd = tool === "add" && !!config?.ok && !config.value;
      return getFailureResult({ tool, project, isFirstAdd }, result);
    }
    const { value: answer, notice } = result;
    return getToolResult(getText({ answer, project: found, notice }));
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

  server.registerTool(
    "add",
    {
      title: "Add Ariakit components",
      description: ADD_DESCRIPTION,
      inputSchema: getToolSchema(addInput),
      annotations: {
        readOnlyHint: false,
        // It never changes the lines of a person. With `openWorldHint: false`
        // too, some editors would not ask before the tool writes.
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args, context) => {
      const input = parseInput(addInput, args);
      if (!input.ok) return getToolResult({ text: input.text, isError: true });
      const { project, css, folders, useClient } = input.value;
      return run({
        tool: "add",
        project,
        context,
        getConfig: (path) => {
          const found = readProject(path, "mcp");
          return found.ok ? { ok: true, value: found.value.config } : found;
        },
        getProblem: (config) => {
          if (config) return;
          if (css && folders?.components && useClient != null) return;
          return FIRST_ADD_TEXT;
        },
        command: getAddCommand(input.value),
        // Without `install`, because the agent installs the packages.
        getResult: (signal) => {
          const options = { client: "mcp", ...input.value, signal } as const;
          const plan = () => {
            const planning = planAdd(options);
            // A stopped call does not wait for its plan, which can still save a
            // login.
            onCall?.(planning);
            return planning;
          };
          return changeProject({ project, plan, signal });
        },
        getText: ({ answer, notice }) => ({
          text: removeControls(getAddText(answer, notice)),
        }),
      });
    },
  );

  return server;
}
