import css from "@shikijs/langs/css";
import diff from "@shikijs/langs/diff";
import html from "@shikijs/langs/html";
import javascript from "@shikijs/langs/javascript";
import json from "@shikijs/langs/json";
import jsx from "@shikijs/langs/jsx";
import markdown from "@shikijs/langs/markdown";
import shellscript from "@shikijs/langs/shellscript";
import tsx from "@shikijs/langs/tsx";
import typescript from "@shikijs/langs/typescript";
import githubDark from "@shikijs/themes/github-dark";
import githubLight from "@shikijs/themes/github-light";
import type { HTMLProps } from "clava";
import type { Element, ElementContent } from "hast";
import {
  addClassToHast,
  createHighlighterCoreSync,
  hastToHtml,
  splitTokens,
} from "shiki/core";
import type { ShikiTransformer } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import {
  codeBlockMarkedLine,
  codeBlockMarkedText,
} from "../styles/code-block.ts";

// Import this module only on the server or at build time to keep Shiki out of
// browser bundles. Type-only imports are safe anywhere.

// The JavaScript engine also works where Oniguruma's WASM file can't load.
const highlighter = createHighlighterCoreSync({
  themes: [githubLight, githubDark],
  langs: [
    css,
    diff,
    html,
    javascript,
    json,
    jsx,
    markdown,
    shellscript,
    tsx,
    typescript,
  ],
  engine: createJavaScriptRegexEngine(),
});

/**
 * A language that `highlight` supports. `text` shows the code with no syntax
 * colors. Add a grammar to the highlighter above to support another one.
 */
export type HighlightLanguage =
  | "bash"
  | "css"
  | "diff"
  | "html"
  | "javascript"
  | "js"
  | "json"
  | "jsx"
  | "markdown"
  | "md"
  | "sh"
  | "text"
  | "ts"
  | "tsx"
  | "typescript";

/**
 * Text to mark. A string marks each occurrence of the text. A tuple marks only
 * the occurrences at the zero-based indexes after the text, such as
 * `["open", 0, 2]` for the first and the third.
 */
export type HighlightWord = string | [text: string, ...occurrences: number[]];

export interface HighlightOptions {
  /** The one-based numbers of the lines to mark. */
  lines?: number[];
  /**
   * The text to mark. Occurrences count across the whole code, not per line.
   * Marks that overlap or touch become one mark, and a mark can span tokens and
   * lines.
   */
  words?: HighlightWord[];
}

export interface HighlightResult {
  /**
   * The HTML of the lines, for the `html` prop of `CodeBlockCode`. Each line is
   * a `span` element with the `line` class.
   */
  html: string;
  /** The text to copy, for the `copy` prop of `CodeBlockCode`. */
  text: string;
}

interface TextRange {
  start: number;
  end: number;
}

function getText(node: ElementContent): string {
  if (node.type === "text") return node.value;
  if (node.type !== "element") return "";
  return node.children.map(getText).join("");
}

/** Returns matches in source order and merges ranges that touch or overlap. */
function findWordRanges(code: string, words: HighlightWord[]) {
  const ranges: TextRange[] = [];
  for (const word of words) {
    const [text, ...occurrences] = typeof word === "string" ? [word] : word;
    if (!text) continue;
    let occurrence = 0;
    let index = code.indexOf(text);
    while (index !== -1) {
      if (!occurrences.length || occurrences.includes(occurrence)) {
        ranges.push({ start: index, end: index + text.length });
      }
      occurrence++;
      index = code.indexOf(text, index + 1);
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  const merged: TextRange[] = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
      continue;
    }
    merged.push({ ...range });
  }
  return merged;
}

/**
 * Splits ranges across lines and makes each offset relative to the start of its
 * line. Each line renders in a separate element.
 */
function splitRangesByLine(code: string, ranges: TextRange[]) {
  const rangesByLine = new Map<number, TextRange[]>();
  let lineStart = 0;
  let rangeIndex = 0;
  for (const [lineIndex, line] of code.split("\n").entries()) {
    const lineEnd = lineStart + line.length;
    for (let i = rangeIndex; i < ranges.length; i++) {
      const range = ranges[i];
      if (!range) break;
      if (range.start >= lineEnd) break;
      const start = Math.max(range.start, lineStart);
      const end = Math.min(range.end, lineEnd);
      if (end > start) {
        const lineRanges = rangesByLine.get(lineIndex) ?? [];
        lineRanges.push({ start: start - lineStart, end: end - lineStart });
        rangesByLine.set(lineIndex, lineRanges);
      }
      if (range.end <= lineEnd + 1) {
        rangeIndex = i + 1;
      }
    }
    lineStart = lineEnd + 1;
  }
  return rangesByLine;
}

function addStyleProps(node: Element, { class: className, style }: HTMLProps) {
  addClassToHast(node, className);
  if (!style) return;
  node.properties.style = style;
}

/**
 * Creates a highlight for a range. Pass the enclosing token when the mark
 * should use its colors.
 */
function createMark(children: ElementContent[], token?: Element): Element {
  const mark: Element = {
    type: "element",
    tagName: "span",
    properties: {},
    children,
  };
  const $token = token?.properties.style != null;
  addStyleProps(mark, codeBlockMarkedText.html({ $token }));
  return mark;
}

/**
 * Marks ranges in place after Shiki splits tokens at the range boundaries. A
 * mark inside a single token inherits its colors. A mark across tokens wraps
 * them together.
 */
function markTokens(line: Element, ranges: TextRange[]) {
  const bounds: TextRange[] = [];
  let column = 0;
  for (const child of line.children) {
    const length = getText(child).length;
    bounds.push({ start: column, end: column + length });
    column += length;
  }
  // From the last range, so splicing doesn't move the tokens of the others.
  for (const range of [...ranges].reverse()) {
    const first = bounds.findIndex((bound) => bound.start === range.start);
    const last = bounds.findIndex((bound) => bound.end === range.end);
    if (first === -1) continue;
    if (last < first) continue;
    const children = line.children.slice(first, last + 1);
    const token = children[0];
    if (children.length === 1 && token?.type === "element") {
      token.children = [createMark(token.children, token)];
      continue;
    }
    line.children.splice(first, children.length, createMark(children));
  }
}

function createMarksTransformer(
  code: string,
  { lines = [], words = [] }: HighlightOptions,
): ShikiTransformer {
  const markedLines = new Set(lines);
  const wordRanges = findWordRanges(code, words);
  const rangesByLine = splitRangesByLine(code, wordRanges);
  return {
    name: "ariakit:marks",
    tokens(tokens) {
      if (!wordRanges.length) return;
      const offsets = wordRanges.flatMap((range) => [range.start, range.end]);
      return splitTokens(tokens, offsets);
    },
    line(node, lineNumber) {
      if (markedLines.has(lineNumber)) {
        addStyleProps(node, codeBlockMarkedLine.html());
      }
      const ranges = rangesByLine.get(lineNumber - 1);
      if (!ranges) return;
      markTokens(node, ranges);
    },
  };
}

/**
 * Highlights code with Shiki on the server or at build time. Pass the result to
 * a component that the browser hydrates: it never loads Shiki. Mark lines and
 * text with `options`.
 * @example
 * const code = highlight(source, "tsx", { lines: [3], words: ["count"] });
 * <CodeBlock title="counter.tsx">
 *   <CodeBlockCode html={code.html} copy={code.text} />
 * </CodeBlock>
 */
export function highlight(
  code: string,
  lang: HighlightLanguage,
  options: HighlightOptions = {},
): HighlightResult {
  const root = highlighter.codeToHast(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    // Each token gets --shiki-light and --shiki-dark, and no color of its own.
    // The codeBlockCode style recipe adapts them to the layer.
    defaultColor: false,
    transformers: [createMarksTransformer(code, options)],
  });
  const pre = root.children[0];
  if (pre?.type !== "element") {
    throw new Error("Shiki returned no pre element");
  }
  const codeElement = pre.children[0];
  if (codeElement?.type !== "element") {
    throw new Error("Shiki returned no code element");
  }
  return {
    html: hastToHtml({ type: "root", children: codeElement.children }),
    text: code,
  };
}
