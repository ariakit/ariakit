import { getSimilarText } from "../next-steps.ts";
import type { Code, ErrorData, Result } from "../protocol.ts";
import { count, getCall } from "./answer.ts";

export type ErrorResult = Extract<Result<never>, { ok: false }>;

type ErrorOf<C extends Code> = Extract<ErrorResult, { code: C }>;

function getSignInText({ message, data }: ErrorOf<"SIGN_IN">, now: number) {
  const minutes = Math.max(1, Math.ceil((data.expiresAt - now) / 60_000));
  return [
    message,
    "Show this to the user:",
    `Open ${data.url} and check that the page shows the code ${data.userCode}.`,
    `An account is free. The link works for ${count(minutes, "minute")}. Call this tool again after the user allowed it, and not before.`,
  ].join("\n");
}

function getProjectText({ nearest, packages }: ErrorData["PROJECT"]) {
  if (packages?.length) {
    return `Pass the folder of one app as "project". These packages have React: ${packages.join(", ")}`;
  }
  if (nearest) {
    return `The nearest package.json is in ${nearest}. Pass that folder as "project" if it is the app.`;
  }
  return 'Pass the absolute path of the folder with the package.json of the app as "project".';
}

function getNameText(
  { similar }: ErrorData["NAME"],
  tool: Tool,
  project?: string,
) {
  const all = `Call ${getCall("list", { project })} for all names.`;
  const names = getSimilarText(similar, tool === "list" ? "groups" : "names");
  return names ? `${names}\n${all}` : all;
}

export type Tool = "list" | "read";

export interface GetErrorTextParams {
  result: ErrorResult;
  tool: Tool;
  /** The one of the call, for the calls that the text names. */
  project?: string;
  /** In milliseconds, as from `Date.now()`. */
  now: number;
}

/** What the agent or the person does next. */
function getNextStep(
  result: Exclude<ErrorResult, ErrorOf<"SIGN_IN">>,
  tool: Tool,
  project?: string,
) {
  switch (result.code) {
    case "UPGRADE":
      return `Tell the user to restart the editor, because that starts the newest version. If that does not help, the settings of the editor must run: ${result.data.command} mcp`;
    case "LIMIT":
      return "Wait a minute, and then call this tool again.";
    case "REQUEST":
      return "Look at the inputs, and call this tool again.";
    case "SERVER":
      return "Call this tool again in a minute. If it fails again, tell the user.";
    case "NETWORK":
      return "Ariakit needs the network. Call this tool again. If it fails again, tell the user.";
    case "NAME":
      return getNameText(result.data, tool, project);
    case "NEEDS_UPDATE":
      return 'To read the newest version, call this tool again without "project". Before you add it, call update for this project.';
    case "VERSION":
      return 'With a "project", look at the version in its ariakit.json. Without "project", this tool uses the newest version.';
    case "PROJECT":
      return getProjectText(result.data);
    case "CONFIG":
      return 'Look at the ariakit.json of the project. Without "project", this tool uses the newest version.';
    case "PLUS":
      return `Ariakit Plus: ${result.data.url}\nWithout Plus, this works in the terminal, with the same account:\n${result.data.command}`;
    case "WRITE":
      return "Ask the user to look at this. Then call this tool again.";
    default:
      // The other ones come only from a tool that changes a project.
      return "Tell the user.";
  }
}

/** What is wrong, and what the agent or the person does next. */
export function getErrorText({
  result,
  tool,
  project,
  now,
}: GetErrorTextParams) {
  if (result.code === "SIGN_IN") return getSignInText(result, now);
  return `${result.message}\n${getNextStep(result, tool, project)}`;
}

/** For an error that we did not expect. */
export function getUnknownErrorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return `The Ariakit MCP server has a problem: ${message}\nCall this tool again. If it fails again, tell the user.`;
}
