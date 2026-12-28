import type { Project } from "../project.ts";
import type { Answer } from "../protocol.ts";
import { formatJson } from "../terminal.ts";
import { getByteLength, MAX_ANSWER_BYTES, splitText } from "./pages.ts";

export interface AnswerText {
  text: string;
  /** The tool did not do its work. The text says what to do next. */
  isError?: boolean;
}

function formatInput(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(formatInput).join(", ")}]`;
  if (typeof value !== "object" || !value) return formatJson(value);
  const entries = Object.entries(value)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${JSON.stringify(key)}: ${formatInput(value)}`);
  return entries.length ? `{ ${entries.join(", ")} }` : "{}";
}

/** A call that an agent can copy, such as `read({ "name": "dialog" })`. */
export function getCall(tool: string, input: Record<string, unknown>) {
  return `${tool}(${formatInput(input)})`;
}

/** For the agent, because nobody else sees that a project is older. */
export function getUpdateSuggestion(
  { version, latest }: Answer,
  project?: Pick<Project, "path">,
) {
  if (!project) return;
  if (version === latest) return;
  const call = getCall("update", { project: project.path });
  return `Ariakit has a newer version than this project. Tell the user once, in one sentence, and ask if you can update it. Only after a yes, call ${call}`;
}

/**
 * Leads to the rules in a project with Ariakit. The agent designs the screen
 * after `list` and `add`, and it may not know the tool.
 */
export const GUIDE_HINT = `Before you design or change a screen of this project, read the design rules once: ${getCall("guide", { topic: "design" })}`;

/** Joins the parts of an answer that are there, with an empty line between. */
export function joinBlocks(...blocks: Array<string | undefined>) {
  return blocks.filter(Boolean).join("\n\n");
}

export function count(amount: number, word: string) {
  return `${amount} ${word}${amount === 1 ? "" : "s"}`;
}

/** The notice is the last line of each answer, because agents read it once. */
export function addNotice(text: string, notice?: string) {
  return joinBlocks(text, notice);
}

export interface GetLimitedTextParams {
  header: string;
  /** Lines of any length. Only these are cut. */
  body: string;
  /** Says that there is more, and where. Only in an answer that was cut. */
  cut: string;
  footer?: string;
  notice?: string;
}

/** An answer that has the start of a long text when it does not fit. */
export function getLimitedText({
  header,
  body,
  cut,
  footer,
  notice,
}: GetLimitedTextParams) {
  const getText = (text: string, isCut: boolean) =>
    addNotice(
      joinBlocks(header, text.trimEnd(), isCut ? cut : undefined, footer),
      notice,
    );
  const reserved = getByteLength(getText("-", true));
  const [start = "", ...rest] = splitText(body, MAX_ANSWER_BYTES - reserved);
  return getText(start, rest.length > 0);
}
