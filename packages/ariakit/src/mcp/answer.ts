import { formatJson } from "../terminal.ts";
import { getByteLength, MAX_ANSWER_BYTES, splitText } from "./pages.ts";

export interface AnswerText {
  text: string;
  /** The tool did not do its work. The text says what to do next. */
  isError?: boolean;
}

/** A call that an agent can copy, such as `read({ "name": "dialog" })`. */
export function getCall(tool: string, input: Record<string, unknown>) {
  const entries = Object.entries(input)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => {
      const text = Array.isArray(value)
        ? `[${value.map((item) => formatJson(item)).join(", ")}]`
        : formatJson(value);
      return `${JSON.stringify(key)}: ${text}`;
    });
  return entries.length ? `${tool}({ ${entries.join(", ")} })` : `${tool}({})`;
}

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
