/** A text that is no JSON. */
export class JsonError extends Error {
  override name = "JsonError";
  readonly line: number;
  /** Whether the line is a mark of a Git conflict. */
  readonly isConflict: boolean;
  constructor(message: string, line: number, isConflict = false) {
    super(message);
    this.line = line;
    this.isConflict = isConflict;
  }
}

export interface JsonDocument {
  value: unknown;
  /**
   * The line of a value. For a value that is not there, the line of the closest
   * one around it.
   */
  getLine: (path: readonly PropertyKey[]) => number;
}

interface Token {
  text: string;
  line: number;
}

// Space, a comment, a string, a sign, or a word such as `true` or `1.5`.
const tokenPattern =
  /(\s+)|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|"(?:[^"\\\n]|\\.)*"|[{}[\],:]|[^\s{}[\],:"/]+/y;

const conflictPattern = /^(?:<{7}|={7}|>{7}|\|{7})/;

function getTokens(text: string, comments: boolean) {
  const tokens: Token[] = [];
  const pattern = new RegExp(tokenPattern);
  let line = 1;
  // Some editors save a mark for the byte order.
  pattern.lastIndex = text.startsWith("\uFEFF") ? 1 : 0;
  while (pattern.lastIndex < text.length) {
    // The pattern forgets its place when nothing matches.
    const character = text[pattern.lastIndex];
    const match = pattern.exec(text);
    if (!match) {
      throw new JsonError(`The ${character} is wrong here`, line);
    }
    const [token, space, comment] = match;
    if (comment && !comments) {
      throw new JsonError("A comment is not allowed", line);
    }
    if (conflictPattern.test(token)) {
      throw new JsonError("There is a conflict from Git", line, true);
    }
    if (!space && !comment) {
      tokens.push({ text: token, line });
    }
    line += token.split("\n").length - 1;
  }
  return { tokens, lastLine: line };
}

/**
 * Parses JSON, and knows the line of each value and of an error, which
 * `JSON.parse` does not say in each case. With `comments`, it also takes
 * comments and a comma after the last value, as `tsconfig.json` can have.
 *
 * @throws {JsonError} When the text is wrong.
 */
export function parseJson(text: string, { comments = false } = {}) {
  const { tokens, lastLine } = getTokens(text, comments);
  const lines = new Map<string, number>();
  let index = 0;

  const next = (): Token =>
    tokens[index] ?? { text: "the end of the file", line: lastLine };

  const fail = (expected: string): never => {
    const { text, line } = next();
    throw new JsonError(`Expected ${expected}, but found ${text}`, line);
  };

  const skip = (sign: string) => {
    if (next().text !== sign) return false;
    index++;
    return true;
  };

  /** Parses what is between two signs, with commas between the parts. */
  const parseParts = (end: string, parsePart: () => void) => {
    while (!skip(end)) {
      parsePart();
      if (skip(end)) return;
      if (!skip(",")) fail(`"," or "${end}"`);
      if (!comments && next().text === end) fail("a value after the comma");
    }
  };

  const parseWord = (expected: string): unknown => {
    try {
      const value: unknown = JSON.parse(next().text);
      index++;
      return value;
    } catch {
      return fail(expected);
    }
  };

  const parseValue = (path: PropertyKey[]): unknown => {
    lines.set(JSON.stringify(path), next().line);
    if (skip("[")) {
      const list: unknown[] = [];
      parseParts("]", () => list.push(parseValue([...path, list.length])));
      return list;
    }
    if (!skip("{")) return parseWord("a value");
    const entries: [string, unknown][] = [];
    parseParts("}", () => {
      if (!next().text.startsWith('"')) fail("a name in double quotes");
      const key = String(parseWord("a name in double quotes"));
      if (!skip(":")) fail('":"');
      entries.push([key, parseValue([...path, key])]);
    });
    return Object.fromEntries(entries);
  };

  const value = parseValue([]);
  if (index < tokens.length) fail("the end of the file");

  const getLine = (path: readonly PropertyKey[]): number => {
    const line = lines.get(JSON.stringify(path));
    if (line != null) return line;
    return path.length ? getLine(path.slice(0, -1)) : 1;
  };
  const document: JsonDocument = { value, getLine };
  return document;
}
