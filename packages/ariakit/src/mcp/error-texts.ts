import type { Failure } from "../api.ts";
import { getCommand, getSimilarText, isGitConflict } from "../next-steps.ts";
import type { Code, ErrorData } from "../protocol.ts";
import { count, getCall } from "./answer.ts";
import { MAX_ANSWER_BYTES, splitText } from "./pages.ts";

/** The rest of an answer is for the next step and the notice. */
const MAX_MESSAGE_BYTES = MAX_ANSWER_BYTES * 0.7;

type ErrorOf<C extends Code> = Extract<Failure, { code: C }>;

function getSignInText({ message, data }: ErrorOf<"SIGN_IN">, now: number) {
  const minutes = Math.max(1, Math.ceil((data.expiresAt - now) / 60_000));
  return [
    message,
    "Show this to the user:",
    `Open ${data.url} and check that the page shows the code ${data.userCode}.`,
    `An account is free. The link works for ${count(minutes, "minute")}. Call this tool again after the user allowed it, and not before.`,
  ].join("\n");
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

export type Tool = "list" | "read" | "add";

export interface GetErrorTextParams {
  result: Failure;
  tool: Tool;
  /** The one of the call, for the calls that the text names. */
  project?: string;
  /** The project has no `ariakit.json`, so its folders can still change. */
  isFirstAdd?: boolean;
  /** In milliseconds, as from `Date.now()`. */
  now: number;
}

function getUpdateCommand(project?: string) {
  return getCommand("update", ...(project ? ["--cwd", project] : []));
}

/** What the agent asks the user, because no tool does this. */
function getUpdateText(tool: Tool, project?: string) {
  const command = getUpdateCommand(project);
  const text = `ask the user to run this in the terminal, which updates the project: ${command}`;
  if (tool === "add") {
    return `First ${text}\nThen call this tool again.`;
  }
  return `To read the newest version, call this tool again without "project". Before you add it, ${text}`;
}

/** What the agent or the person does next. */
function getNextStep(
  result: Exclude<Failure, ErrorOf<"SIGN_IN">>,
  { tool, project, isFirstAdd }: Omit<GetErrorTextParams, "result">,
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
      return 'Pass the absolute path of the folder with the package.json of the app as "project".';
    case "CONFIG":
      if (isGitConflict(result)) {
        return `Ask the user before you change this file. To update the project, the user runs this in the terminal: ${getUpdateCommand(project)}\nThen call this tool again.`;
      }
      // There is no `ariakit.json` yet, but a folder can be a link out of the
      // project.
      if (isFirstAdd) {
        return 'Call add again with other "folders" or another "css".';
      }
      if (tool === "add") {
        return 'Look at the ariakit.json of the project. After the first add, call add with only "names" and "project".';
      }
      return 'Look at the ariakit.json of the project. Without "project", this tool uses the newest version.';
    case "PLUS":
      return `Ariakit Plus: ${result.data.url}\nWithout Plus, this works in the terminal, with the same account:\n${result.data.command}`;
    case "CSS":
      return 'Call add again with another "css".';
    case "REQUIREMENT":
      return "Tell the user that the Ariakit components work only without a prefix.";
    case "EXISTS":
      if (isFirstAdd) {
        return 'This tool never replaces a file. On the first add, "folders" can name another folder.';
      }
      return "This tool never replaces a file. Move or rename these files, or keep them and leave out this name.";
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
function getShortMessage({ code, message }: Failure) {
  // Only this message says which files could not go back, and where their old
  // texts are. So it stays whole, also when an answer is then too long.
  if (code === "WRITE") return message;
  const [start = "", ...rest] = splitText(message, MAX_MESSAGE_BYTES);
  return rest.length ? `${start} (and more)` : start;
}

/** The message, which also says that a tool for changes did nothing. */
function getMessage({ code, message }: Failure, tool: Tool) {
  if (tool !== "add") return message;
  // Its next step says it, because sometimes a file could not go back.
  if (code === "WRITE") return message;
  if (message.endsWith("nothing was written.")) return message;
  // On its own line, because a message can end with a name.
  return `${message}\nThis tool changed nothing.`;
}

/** What is wrong, and what the agent or the person does next. */
export function getErrorText({ result, ...params }: GetErrorTextParams) {
  if (result.code === "SIGN_IN") return getSignInText(result, params.now);
  const message = getShortMessage(result);
  const text = getMessage({ ...result, message }, params.tool);
  return `${text}\n${getNextStep(result, params)}`;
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

/**
 * For the first `add` without the facts that only the agent knows. We never
 * guess them.
 */
export const FIRST_ADD_TEXT = `The first add in a project needs three more inputs:
"folders": the folder for the component files, as a path from the project folder, such as { "components": "src/components/ui" }
"css": the stylesheet of the app with Tailwind CSS, as a path from the project folder, such as "src/index.css"
"useClient": true for an app with React Server Components, such as Next.js, and false for any other
"imports" is optional, such as { "components": "@/components/ui" }. Without it, the component files import each other by relative paths.
This tool changed nothing. Call it again with these inputs. ariakit.json keeps them, so later calls need only "names" and "project".`;

/** For an error that we did not expect. */
export function getUnknownErrorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return `The Ariakit MCP server has a problem: ${message}\nCall this tool again. If it fails again, tell the user.`;
}
