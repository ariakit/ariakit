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
  Answer,
  ChangeProject,
  GetDocs,
  GetGuide,
  GetList,
  PlanAdd,
  PlanUpdate,
  ProjectConfig,
  Result,
} from "../protocol.ts";
import { removeControls } from "../terminal.ts";
import { version } from "../version.ts";
import type { AnswerText } from "./answer.ts";
import { getUpdateSuggestion, joinBlocks } from "./answer.ts";
import {
  ADD_DESCRIPTION,
  getAddCommand,
  getAddText,
  getMergeParts,
  getMergeText,
  getUpdateCommand,
  getUpdateCommandHint,
  getUpdateText,
  UPDATE_DESCRIPTION,
} from "./change-texts.ts";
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
  guideInput,
  listInput,
  parseInput,
  readInput,
  updateInput,
} from "./inputs.ts";
import { createSignInWindow } from "./sign-in.ts";
import {
  getGuideText,
  getListText,
  getReadText,
  GUIDE_DESCRIPTION,
  INSTRUCTIONS,
  LIST_DESCRIPTION,
  READ_DESCRIPTION,
} from "./texts.ts";
import type { VersionProject } from "./texts.ts";

/** The functions that the command line has too. */
export interface ServerParams {
  getList: GetList;
  getDocs: GetDocs;
  getGuide: GetGuide;
  readProject: (path: string, client: "mcp") => Result<Project>;
  planAdd: PlanAdd;
  planUpdate: PlanUpdate;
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

type ToolCall = Omit<GetErrorTextParams, "result" | "now" | "notice">;

function getFailureResult(call: ToolCall, result: Failure) {
  const { notice } = result;
  const error = getErrorText({ ...call, result, now: Date.now(), notice });
  const text = removeControls(error);
  return getToolResult({ text, isError: true });
}

/** Creates the server of one connection. */
export function createServer(
  {
    getList,
    getDocs,
    getGuide,
    readProject,
    planAdd,
    planUpdate,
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

  // For each project, the lines to merge after the last update. After it, no
  // program can find them again.
  const mergeParts = new Map<string, { version: string; parts: string[] }>();

  // The paths of the projects. An agent must not ask a person again and again,
  // also not after an error that says to ask, or after a plan.
  const suggested = new Set<string>();

  /** The suggestion of an update, for the first answer about a project. */
  const takeSuggestion = (answer: Answer, project?: VersionProject) => {
    if (!project || suggested.has(project.path)) return;
    const suggestion = getUpdateSuggestion(answer, project);
    if (suggestion) suggested.add(project.path);
    return suggestion;
  };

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
    commandHint?: string;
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
    commandHint,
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
      const text = removeControls(
        getTimeoutText({ siteUrl, command, commandHint }),
      );
      return getToolResult({ text, isError: true });
    }
    if (isInputRequiredResult(result)) return result;
    if (!result.ok) {
      // Another call of `add` can write the settings while this one waits.
      const config = project == null ? undefined : getConfig(project);
      const isFirstAdd = tool === "add" && !!config?.ok && !config.value;
      if (project != null && result.code === "NEEDS_UPDATE") {
        suggested.add(project);
      }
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

  /**
   * A stopped call does not wait for its plan, which can still save a login.
   */
  const trackPlan = (plan: ReturnType<PlanAdd>) => {
    onCall?.(plan);
    return plan;
  };

  const run = <T>(params: RunParams<T>) => {
    const call = getSafeAnswer(params);
    onCall?.(call);
    return call;
  };

  server.registerTool(
    "list",
    {
      title: "List Ariakit examples and UI components",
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
        getText: ({ answer, project, notice }) => {
          const suggestion = takeSuggestion(answer, project);
          return {
            text: getListText({
              answer,
              group,
              project,
              notice: joinBlocks(suggestion, notice),
            }),
          };
        },
      });
    },
  );

  server.registerTool(
    "read",
    {
      title: "Read an Ariakit example or UI component",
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
        getText: (params) => {
          const suggestion = takeSuggestion(params.answer, params.project);
          return getReadText({ ...params, part, page, siteUrl, suggestion });
        },
      });
    },
  );

  server.registerTool(
    "guide",
    {
      title: "Read an Ariakit guide",
      description: GUIDE_DESCRIPTION,
      inputSchema: getToolSchema(guideInput),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args, context) => {
      const input = parseInput(guideInput, args);
      if (!input.ok) return getToolResult({ text: input.text, isError: true });
      const { topic } = input.value;
      return run({
        tool: "guide",
        context,
        getResult: (signal) => getGuide({ client: "mcp", topic, signal }),
        getText: ({ answer, notice }) => ({
          text: getGuideText(answer, notice),
        }),
      });
    },
  );

  server.registerTool(
    "add",
    {
      title: "Add Ariakit UI components",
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
          const plan = () => trackPlan(planAdd(options));
          return changeProject({ project, plan, signal });
        },
        getText: ({ answer: plan, project, notice }) => {
          const { to: version, latest } = plan;
          const suggestion = takeSuggestion({ version, latest }, project);
          const text = getAddText(plan, joinBlocks(suggestion, notice));
          return { text: removeControls(text) };
        },
      });
    },
  );

  server.registerTool(
    "update",
    {
      title: "Update Ariakit UI components",
      description: UPDATE_DESCRIPTION,
      inputSchema: getToolSchema(updateInput),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args, context) => {
      const input = parseInput(updateInput, args);
      if (!input.ok) return getToolResult({ text: input.text, isError: true });
      const { apply, page, ...options } = input.value;
      const { project } = options;
      suggested.add(project);
      // Agents also send the default, so the first part is no request for
      // lines.
      if (page > 1) {
        const parts = mergeParts.get(project)?.parts;
        const text = getMergeText({ project, parts, page });
        if (text) return getToolResult({ text: removeControls(text) });
        const problem = `There is no part ${page}. Only the server that wrote an update has the lines to bring in, until it stops. Git shows what the update changed.`;
        return getToolResult({ text: problem, isError: true });
      }
      const isDryRun = !apply;
      return run({
        tool: "update",
        project,
        context,
        command: getUpdateCommand({ project, isDryRun }),
        commandHint: getUpdateCommandHint(isDryRun),
        getResult: (signal) => {
          const plan = () =>
            trackPlan(planUpdate({ client: "mcp", ...options, signal }));
          if (!apply) return plan();
          return changeProject({ project, plan, signal });
        },
        getText: ({ answer: plan, notice }) => {
          // The same call again changes nothing, and must not lose the lines.
          if (apply && (plan.write.length || plan.remove.length)) {
            const parts = getMergeParts(plan);
            mergeParts.set(project, { version: plan.to, parts });
          }
          const earlier = mergeParts.get(project);
          const text = getUpdateText({
            plan,
            isApplied: apply,
            earlierParts:
              apply && earlier?.version === plan.to ? earlier.parts : [],
            notice,
          });
          return { text: removeControls(text) };
        },
      });
    },
  );

  return server;
}
