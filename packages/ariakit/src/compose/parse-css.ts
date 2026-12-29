// Cuts a stylesheet into its top-level statements, such as the rules of a style
// recipe.
import parse from "postcss/lib/parse";

export interface CssStatement {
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
export function parseCss(css: string): ParsedCss {
  // A source map would be a file that nobody needs here.
  const root = parse(css, { map: false });
  const statements: CssStatement[] = [];
  let position = 0;
  for (const { type, source } of root.nodes) {
    if (type === "comment" || !source?.start || !source.end) continue;
    const comment = css.slice(position, source.start.offset).trimStart();
    // A comment at the end of the line belongs to the statement before it.
    const restPattern =
      /;?(?:(?:[ \t]*\/\*(?:(?!\*\/).)*\*\/)+[ \t]*(?=\n|$))?/y;
    restPattern.lastIndex = source.end.offset;
    const [rest = ""] = restPattern.exec(css) ?? [];
    position = source.end.offset + rest.length;
    statements.push({
      comment,
      text: css.slice(source.start.offset, position).trimEnd(),
    });
  }
  return { statements, rest: css.slice(position).trim() };
}
