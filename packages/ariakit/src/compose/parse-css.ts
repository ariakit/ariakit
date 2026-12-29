// Cuts a stylesheet into its top-level statements, such as the rules of a style
// recipe.
import type { ChildNode, Node } from "postcss";
import parse from "postcss/lib/parse";

export interface CssStatement {
  node: ChildNode;
  /** The comments above it, with all space up to the statement. */
  comment: string;
  /** With a comment at the end of its last line. */
  text: string;
}

export interface ParsedCss {
  statements: CssStatement[];
  /** The comments below the last statement. */
  rest: string;
}

/**
 * Throws a `CssSyntaxError` of PostCSS for a stylesheet with a syntax error.
 */
export function readCssNodes(css: string): ChildNode[] {
  // A source map would be a file that nobody needs here.
  const root = parse(css, { map: false });
  // Only the parsers of other languages return a document.
  return root.type === "root" ? root.nodes : [];
}

/** Where a statement ends, with its semicolon. */
export function getCssEnd({ source }: Node, css: string) {
  const offset = source?.end?.offset ?? css.length;
  return css[offset] === ";" ? offset + 1 : offset;
}

/**
 * The same, with the comments that fill the rest of its line. They belong to
 * it, and not to the statement below.
 */
function getLineEnd(nodes: Node[], index: number, css: string) {
  const node = nodes[index];
  const end = node?.source?.end;
  if (!end) return css.length;
  const offset = getCssEnd(node, css);
  let lastOffset = offset;
  for (let i = index + 1; i < nodes.length; i++) {
    const { type, source } = nodes[i] ?? {};
    if (source?.start?.line !== end.line) break;
    if (type !== "comment" || source.end?.line !== end.line) return offset;
    lastOffset = source.end.offset;
  }
  return lastOffset;
}

/** Throws the same error as `readCssNodes`. */
export function parseCss(css: string): ParsedCss {
  const nodes = readCssNodes(css);
  const statements: CssStatement[] = [];
  let position = 0;
  for (const [index, node] of nodes.entries()) {
    const { type, source } = node;
    if (type === "comment" || !source?.start) continue;
    const comment = css.slice(position, source.start.offset).trimStart();
    position = getLineEnd(nodes, index, css);
    statements.push({
      node,
      comment,
      text: css.slice(source.start.offset, position).trimEnd(),
    });
  }
  return { statements, rest: css.slice(position).trim() };
}
