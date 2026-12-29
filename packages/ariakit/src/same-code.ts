// Says whether two texts are the same code in another format. When it is not
// sure, such as for a syntax error, they are not the same.
import type { ChildNode } from "postcss";
import CssSyntaxError from "postcss/lib/css-syntax-error";
import { readCssNodes } from "./compose/parse-css.ts";
import { CodeError, isNode, parseFile } from "./split-code.ts";
import type { Node } from "./split-code.ts";

// Where something is, and what a formatter can change, such as the quotes.
const ignoredKeys = new Set(["start", "end", "__contentEnd", "extra"]);

/**
 * The text of an element as React shows it. Another space, such as one without
 * a line break, stays.
 */
function getJsxText(text: string) {
  return text
    .split("\n")
    .map((line, index, { length }) => {
      const start = index ? line.replace(/^[ \t]+/, "") : line;
      return index < length - 1 ? start.replace(/[ \t\r]+$/, "") : start;
    })
    .filter(Boolean)
    .join(" ");
}

/** The text of `{" "}`, which a formatter adds at the end of a line. */
function getStringChild({ type, expression }: Node) {
  if (type !== "JSXExpressionContainer" || !expression) return;
  const { value } = expression;
  return typeof value === "string" ? value : undefined;
}

/** The nodes in an element, with one text in place of the ones in a row. */
function getJsxChildren(children: Node[]) {
  const result: unknown[] = [];
  let text = "";
  for (const child of children) {
    const string =
      child.type === "JSXText"
        ? getJsxText(String(child.value))
        : getStringChild(child);
    if (string != null) {
      text += string;
      continue;
    }
    result.push(text, removeFormat(child));
    text = "";
  }
  return [...result, text];
}

/** A value of a syntax tree, without the format of the text. */
function removeFormat(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(removeFormat);
  if (typeof value === "bigint") return `${value}n`;
  if (!value || typeof value !== "object") return value;
  return Object.entries(value)
    .filter(([key]) => !ignoredKeys.has(key) && !/comments$/i.test(key))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, child]) => {
      if (key === "children" && Array.isArray(child)) {
        return [key, getJsxChildren(child)];
      }
      // The name of a property can have quotes.
      const isName =
        key === "key" &&
        isNode(child) &&
        !("computed" in value && value.computed);
      if (isName && child.type === "StringLiteral") return [key, child.value];
      if (isName && child.type === "Identifier") return [key, child.name];
      return [key, removeFormat(child)];
    });
}

function readCode(path: string, text: string) {
  const { statements, comments } = parseFile(path, text);
  const readComment = ({ type, value, start }: Node) => {
    const lines = String(value).split("\n");
    // A formatter changes no word, so this says which code it is about.
    const wordCount = text.slice(0, start).match(/[\w$]+/g)?.length;
    return [type, lines.map((line) => line.trim()).join("\n"), wordCount];
  };
  return [statements.map(removeFormat), comments.map(readComment)];
}

// A string, an address, or an escape, such as the one in `.a\ b`. Each space in
// them has a meaning. A quote in a comment, such as in "it's", starts no
// string.
const cssTextPattern =
  /(\/\*(?:[^*]|\*(?!\/))*\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^"'()]*\)|\\[\s\S])/i;

/** Without what a formatter can change in the value of a property. */
function cleanCssValue(text: string) {
  return (
    text
      // Prettier writes `size* 2` for `size * 2` in a function.
      .replace(/ ?([*/]) ?/g, "$1")
      .replace(/#[\da-f]{3,8}\b/gi, (color) => color.toLowerCase())
  );
}

/** Without the spaces around the signs of a selector or a condition. */
function cleanCssSelector(text: string) {
  return text.replace(/ ?([<>]=?|[+~=]) ?/g, "$1");
}

/** Without the spaces and the quotes that a formatter can change. */
function cleanCss(text = "", clean = (text: string) => text) {
  // Each second part has such a text.
  const parts = text.split(cssTextPattern);
  return parts
    .map((part, index) => {
      if (index % 2 === 0) {
        const cleaned = part
          .replace(/[ \t\r\n\f]+/g, " ")
          .replace(/ ?, ?/g, ",")
          .replace(/\( /g, "(")
          .replace(/ \)/g, ")");
        return clean(cleaned);
      }
      if (part.startsWith("/*")) return part.replace(/\s+/g, " ");
      const [, content] = /^["']([^"']*)["']$/.exec(part) ?? [];
      if (content == null) return part;
      // `[type="text"]` and `[type=text]` are the same.
      const isAttribute =
        /= ?$/.test(parts[index - 1] ?? "") &&
        /^\s*(?:[is]\s*)?\]/i.test(parts[index + 1] ?? "");
      if (isAttribute && /^[a-z][\w-]*$/i.test(content)) return content;
      return `"${content}"`;
    })
    .join("")
    .trim();
}

function readCss(nodes: ChildNode[] = []): unknown {
  return nodes.map((node) => {
    const { type, raws } = node;
    const { before = "", between, afterName, important } = raws;
    // PostCSS leaves the comments between other texts out of them, and also a
    // wrong sign before the name of a property.
    const others = [between, afterName, important]
      .filter((text) => typeof text === "string" && text.includes("/*"))
      .concat(before.trim());
    if (type === "comment") return [type, node.text.replace(/\s+/g, " ")];
    if (type === "decl") {
      const value = cleanCss(raws.value?.raw ?? node.value, cleanCssValue);
      return [type, node.prop, value, !!node.important, others];
    }
    const text =
      type === "rule"
        ? (raws.selector?.raw ?? node.selector)
        : (raws.params?.raw ?? node.params);
    const name = type === "rule" ? "" : node.name;
    // A space ends a class, such as `[&>svg]:p-1`. But VS Code writes one after
    // a comma there too, and then our text is the one that works.
    const cleaned =
      name === "apply" ? cleanCss(text) : cleanCss(text, cleanCssSelector);
    return [type, name, cleaned, others, readCss(node.nodes)];
  });
}

/** Whether both texts are the same code, also in another format. */
export function isSameCode(path: string, a: string, b: string) {
  if (a === b) return true;
  const read = (text: string) =>
    JSON.stringify(
      path.endsWith(".css")
        ? readCss(readCssNodes(text))
        : readCode(path, text),
    );
  try {
    return read(a) === read(b);
  } catch (error) {
    if (error instanceof CodeError) return false;
    if (error instanceof CssSyntaxError) return false;
    throw error;
  }
}
