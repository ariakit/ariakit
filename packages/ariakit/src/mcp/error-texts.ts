import { getCommand, getSimilarText } from "../next-steps.ts";
import type { Code, ErrorData, Result } from "../protocol.ts";
import { projectPathSchema } from "../protocol.ts";
import { count, getCall } from "./answer.ts";
import { MAX_ANSWER_BYTES, splitText } from "./pages.ts";

/** The rest of an answer is for the next step and the notice. */
const MAX_MESSAGE_BYTES = MAX_ANSWER_BYTES * 0.7;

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
    const names = packages.slice(0, 20).join(", ");
    const more = packages.length > 20 ? ", and others" : "";
    return `Pass the folder of one app as "project". These packages have React: ${names}${more}`;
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

function getCssText({ found }: ErrorData["CSS"]) {
  if (!found.length) {
    return 'Tailwind CSS needs a stylesheet with @import "tailwindcss" that the app loads. Then call add again.';
  }
  const text =
    'Find out which one the app loads. Then call add again with the same inputs, and with that path as "css".';
  if (found.every((path) => projectPathSchema.safeParse(path).success)) {
    return text;
  }
  // The input "css" refuses such a path.
  return `${text} If the path has a quote or a backslash, ask the user to rename it first.`;
}

function getRequirementText({ missing, url }: ErrorData["REQUIREMENT"]) {
  const guide = url ? ` The guide of Tailwind CSS: ${url}` : "";
  return `The project needs: ${missing.join(", ")}. Ask the user before you change this.${guide}`;
}

function getPackagesText({ project, install }: ErrorData["PACKAGES"]) {
  if (!install) return "Ask the user to update these packages.";
  const commands = install.commands.join("\n");
  return `A newer version can change the app, so ask the user first. Then run this in ${project}, and call this tool again:\n${commands}`;
}

export type Tool = "list" | "read" | "add";

export interface GetErrorTextParams {
  result: ErrorResult;
  tool: Tool;
  /** The one of the call, for the calls that the text names. */
  project?: string;
  /** In milliseconds, as from `Date.now()`. */
  now: number;
}

/** What the agent asks the user, because no tool does this. */
function getUpdateText(tool: Tool, project?: string) {
  const command = getCommand("update", ...(project ? ["--cwd", project] : []));
  const text = `ask the user to run this in the terminal, which updates the project: ${command}`;
  if (tool === "add") {
    return `First ${text}\nThen call this tool again.`;
  }
  return `To read the newest version, call this tool again without "project". Before you add it, ${text}`;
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
      // The message can also say that the tool does not have this at all.
      return "Follow this message. Call this tool again only with other inputs.";
    case "SERVER":
      return "Call this tool again in a minute. If it fails again, tell the user.";
    case "NETWORK":
      return "Ariakit needs the network. Call this tool again. If it fails again, tell the user.";
    case "NAME":
      return getNameText(result.data, tool, project);
    case "NEEDS_UPDATE":
      return getUpdateText(tool, project);
    case "VERSION":
      if (tool === "add") {
        return "Look at the version in the ariakit.json of the project.";
      }
      return 'With a "project", look at the version in its ariakit.json. Without "project", this tool uses the newest version.';
    case "PROJECT":
      return getProjectText(result.data);
    case "CONFIG":
      if (tool === "add") {
        return 'Look at the ariakit.json of the project. After the first add, call add without "css" and "folders".';
      }
      return 'Look at the ariakit.json of the project. Without "project", this tool uses the newest version.';
    case "PLUS":
      return `Ariakit Plus: ${result.data.url}\nWithout Plus, this works in the terminal, with the same account:\n${result.data.command}`;
    case "CSS":
      return getCssText(result.data);
    case "REQUIREMENT":
      return getRequirementText(result.data);
    case "EXISTS":
      return 'Do not delete these files. Before the first add, you can call add again with other "folders". After it, ask the user to move the files.';
    case "PACKAGES":
      return getPackagesText(result.data);
    case "CHANGED":
      return "Call this tool again.";
    case "BUSY":
      return "Call this tool again in a few seconds.";
    case "WRITE":
      if (tool === "add") {
        return "If files could not be put back, the message names them. Otherwise, this tool changed nothing. Ask the user to look at this. Then call this tool again.";
      }
      return "Ask the user to look at this. Then call this tool again.";
    default:
      // The other ones come only from a command in the terminal.
      return "Tell the user.";
  }
}

/** A message can have the paths of many files. */
function getShortMessage({ code, message }: ErrorResult) {
  // Only this message says which files could not go back, and where their old
  // texts are. So it stays whole, also when an answer is then too long.
  if (code === "WRITE") return message;
  const [start = "", ...rest] = splitText(message, MAX_MESSAGE_BYTES);
  return rest.length ? `${start} (and more)` : start;
}

/** The message, which also says that a tool for changes did nothing. */
function getMessage({ code, message }: ErrorResult, tool: Tool) {
  if (tool !== "add") return message;
  // Its next step says it, because sometimes a file could not go back.
  if (code === "WRITE") return message;
  if (message.endsWith("nothing was written.")) return message;
  // On its own line, because a message can end with a name.
  return `${message}\nThis tool changed nothing.`;
}

/** What is wrong, and what the agent or the person does next. */
export function getErrorText({
  result,
  tool,
  project,
  now,
}: GetErrorTextParams) {
  if (result.code === "SIGN_IN") return getSignInText(result, now);
  const message = getShortMessage(result);
  const text = getMessage({ ...result, message }, tool);
  return `${text}\n${getNextStep(result, tool, project)}`;
}

export interface GetTimeoutTextParams {
  siteUrl: string;
  /** Does the same in the terminal. */
  command?: string;
}

/** For a call that has no result when its time is over. */
export function getTimeoutText({ siteUrl, command }: GetTimeoutTextParams) {
  if (!command) {
    return `Cannot reach ${siteUrl} (no answer in time).\nAriakit needs the network. Call this tool again. If it fails again, tell the user.`;
  }
  return `There was no result in time. This tool changed nothing.\nCall this tool again. If it fails again, ask the user to run this in the terminal, where it can take longer: ${command}`;
}

/** For an error that we did not expect. */
export function getUnknownErrorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return `The Ariakit MCP server has a problem: ${message}\nCall this tool again. If it fails again, tell the user.`;
}
