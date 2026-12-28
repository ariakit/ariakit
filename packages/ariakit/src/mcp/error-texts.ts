import type { Failure } from "../api.ts";
import { getSimilarText, isGitConflict } from "../next-steps.ts";
import type { Code, Conflict, ErrorData } from "../protocol.ts";
import { addNotice, count, getCall } from "./answer.ts";
import type { UpdateChoices } from "./change-texts.ts";
import { getConflictsText } from "./change-texts.ts";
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
    `The MCP server needs Ariakit Plus. The link works for ${count(minutes, "minute")}. Call this tool again after the user allowed it, and not before.`,
  ].join("\n");
}

const NO_GUIDE_TEXT = "Without a guide, go on with your task.";

function getNameText(
  { unknown, similar }: ErrorData["NAME"],
  tool: Tool,
  project?: string,
) {
  if (tool === "guide") {
    // These are all topics.
    if (!similar.length) return NO_GUIDE_TEXT;
    const calls = similar.map((topic) => getCall("guide", { topic }));
    return `These calls work: ${calls.join(", ")}`;
  }
  const isList = tool === "list";
  const lines = [
    getSimilarText(similar, isList ? "groups" : "names"),
    `Call ${getCall("list", { project })} for all names.`,
  ];
  // No group has a slash, so this is a name such as `dialog/settings`.
  const name = unknown.find((name) => name.includes("/"));
  if (isList && name) {
    const call = getCall("read", { name, project });
    lines.unshift(`To read an example or a UI component, call ${call}`);
  }
  return lines.filter(Boolean).join("\n");
}

function getRequestText(message: string, tool: Tool, project?: string) {
  // The input has a topic, so this site does not have the guides yet.
  if (tool === "guide") return NO_GUIDE_TEXT;
  if (tool === "update") {
    return 'Call update again without "apply" and "version". Pass only the paths of files with a conflict, each one either in "mine" or in "new".';
  }
  // The message about an example that is only to read starts with its name.
  const [, name] = /^([a-z\d/-]+): /.exec(message) ?? [];
  if (tool === "add" && name) {
    const call = getCall("read", { name, part: "source", project });
    return `To read it, call ${call}. For the other names, call add again without it.`;
  }
  // The message can also say that the tool does not have this at all.
  return "Follow this message. Call this tool again only with other inputs.";
}

function getUpdateRequest(project?: string) {
  const call = getCall("update", { project });
  return `Ask the user if you can update the Ariakit files of the project. Only after a yes, call ${call}`;
}

function getVersionText(tool: Tool, project?: string) {
  // Only an `ariakit.json` or a plan can name a wrong version.
  if (!project) return "Tell the user.";
  const text =
    "The version in the ariakit.json of the project is wrong. The Git history of this file has the one from before.";
  if (tool !== "update") return text;
  return `Call update again without "version". If it fails again: ${text}`;
}

export type Tool = "list" | "read" | "guide" | "add" | "update";

export interface GetErrorTextParams {
  result: Failure;
  tool: Tool;
  /** The one of the call, for the calls that the text names. */
  project?: string;
  /** The project has no `ariakit.json`, so its folders can still change. */
  isFirstAdd?: boolean;
  /** In milliseconds, as from `Date.now()`. */
  now: number;
  /** The ones of a call of `update`. */
  choices?: UpdateChoices;
  /** Gets each conflict of which the text has all lines. */
  onShow?: (conflict: Conflict) => void;
  notice?: string;
}

function isChangeTool(tool: Tool) {
  return tool === "add" || tool === "update";
}

/** The errors with more than a next step. */
type LongError = ErrorOf<"SIGN_IN"> | ErrorOf<"CONFLICT">;

/** What the agent or the person does next. */
function getNextStep(
  result: Exclude<Failure, LongError>,
  { tool, project, isFirstAdd }: Omit<GetErrorTextParams, "result">,
) {
  switch (result.code) {
    case "UPGRADE":
      return `Tell the user to restart the editor, because that starts the newest version. If that does not help, the settings of the editor must run: ${result.data.command} mcp`;
    case "LIMIT":
      return "Wait a minute, and then call this tool again.";
    case "REQUEST":
      return getRequestText(result.message, tool, project);
    case "SERVER":
      return "Call this tool again in a minute. If it fails again, tell the user.";
    case "NETWORK":
      return "Ariakit needs the network. Call this tool again. If it fails again, tell the user.";
    case "NAME":
      return getNameText(result.data, tool, project);
    case "NEEDS_UPDATE":
      if (isChangeTool(tool)) return getUpdateRequest(project);
      return `To read the newest version, call this tool again without "project". To add it, the project needs an update. ${getUpdateRequest(project)}`;
    case "VERSION":
      return getVersionText(tool, project);
    case "PROJECT":
      return 'Pass the absolute path of the folder with the package.json of the app as "project".';
    case "CONFIG":
      if (isGitConflict(result)) {
        const text = "Ask the user before you change this file.";
        if (tool === "update") return `${text} Then call this tool again.`;
        const call = getCall("update", { project });
        return `${text} If the versions were different, then call ${call}\nAfter that, call this tool again.`;
      }
      // There is no `ariakit.json` yet, but a folder can be a link out of the
      // project.
      if (isFirstAdd) {
        return 'Call add again with other "folders" or another "css".';
      }
      if (tool === "add") {
        return 'Look at the ariakit.json of the project. After the first add, call add with only "names" and "project".';
      }
      if (tool === "update") {
        return "Look at the ariakit.json of the project. Without that file, call add first.";
      }
      return 'Look at the ariakit.json of the project. Without "project", this tool uses the newest version.';
    case "PLUS":
      if (tool === "guide") {
        return `Ariakit Plus: ${result.data.url}\n${NO_GUIDE_TEXT}`;
      }
      return `Ariakit Plus: ${result.data.url}\nWithout Plus, this works in the terminal, with the same account:\n${result.data.command}`;
    case "CSS":
      return 'Call add again with another "css".';
    case "REQUIREMENT":
      return "Tell the user that the Ariakit UI components work only without a prefix.";
    case "EXISTS":
      if (tool === "update") {
        return "This tool replaces only the Ariakit files. Move or rename these files, and then call update again.";
      }
      if (isFirstAdd) {
        return 'This tool never replaces a file. On the first add, "folders" can name another folder.';
      }
      return "This tool never replaces a file. Move or rename these files, or keep them and leave out this name.";
    case "CHANGED":
      if (tool === "update") {
        return 'Call update again without "apply" and "version", because the plan can be a different one now.';
      }
      return "Call this tool again.";
    case "BUSY":
      return "Call this tool again in a few seconds.";
    case "WRITE":
      if (isChangeTool(tool)) {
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
  if (!isChangeTool(tool)) return message;
  // Its next step says it, because sometimes a file could not go back.
  if (code === "WRITE") return message;
  if (message.endsWith("nothing was written.")) return message;
  // On its own line, because a message can end with a name.
  return `${message}\nThis tool changed nothing.`;
}

/** What is wrong, and what the agent or the person does next. */
export function getErrorText({ result, ...params }: GetErrorTextParams) {
  const { tool, now, choices = {}, onShow, notice } = params;
  if (result.code === "SIGN_IN") {
    return addNotice(getSignInText(result, now), notice);
  }
  const message = getShortMessage(result);
  const text = getMessage({ ...result, message }, tool);
  if (result.code === "CONFLICT") {
    const plan = result.data;
    return getConflictsText({ message: text, plan, choices, onShow, notice });
  }
  return addNotice(`${text}\n${getNextStep(result, params)}`, notice);
}

export interface GetTimeoutTextParams {
  siteUrl: string;
  /** Does the same in the terminal. */
  command?: string;
  /** What a person must know about the command. */
  commandHint?: string;
}

/** For a call that has no result when its time is over. */
export function getTimeoutText({
  siteUrl,
  command,
  commandHint,
}: GetTimeoutTextParams) {
  if (!command) {
    return `Cannot reach ${siteUrl} (no answer in time).\nAriakit needs the network. Call this tool again. If it fails again, tell the user.`;
  }
  // The formatter of a large project can be the reason too.
  const text = `There was no result in time. This tool changed nothing.\nCall this tool again. If it fails again, ask the user to run this in the terminal, where it can take longer: ${command}`;
  return commandHint ? `${text}\n${commandHint}` : text;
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
