// Tells the code of a file from its comments, strings, and templates. This is
// no parser: it knows enough to find the imports, also next to JSX.

export interface CodeText {
  /**
   * The text with spaces in place of each comment, regular expression, and
   * template with code in it, and of what is in a string or another template.
   * So each character keeps its index.
   */
  code: string;
  /** Where an `import` or `export` can start a declaration. */
  starts: number[];
  /** The start and the end of each comment. */
  comments: [start: number, end: number][];
}

// Space, the start of a comment, a string, a word, or a sign. A string ends on
// its line, so an apostrophe between two tags does not hide the next lines.
const tokenPattern =
  /(\s+)|(\/[/*])|("[^"\\\n]*(?:\\[\s\S][^"\\\n]*)*"|'[^'\\\n]*(?:\\[\s\S][^'\\\n]*)*')|[\w$]+|=>|[\s\S]/y;

/** The end of a template or of a part of it. */
const templatePattern = /\\[\s\S]|`|\$\{/g;

const regexPattern = /\/(?:[^\\/[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[\w$]*/y;

// A slash after one of these starts a regular expression, and is no division or
// tag.
const beforeRegexPattern =
  /^(?:|[!%&(*+,:;=?[^{|~-]|=>|await|case|else|in|of|return|throw|typeof|yield)$/;

/** The code after a `{`, or the code of the whole text. */
interface Block {
  /** Whether it is after the `${` of a template. */
  isTemplate?: boolean;
  /** How many `(` and `[` are open. */
  brackets: number;
}

export function hideText(text: string): CodeText {
  const starts: CodeText["starts"] = [];
  const comments: CodeText["comments"] = [];
  const lastCommentEnd = text.lastIndexOf("*/");
  const parts: string[] = [];
  const blocks: Block[] = [];
  let block: Block = { brackets: 0 };
  let index = 0;
  let lastToken = "";
  let hasLineBreak = true;

  const add = (part: string) => {
    parts.push(part);
    index += part.length;
  };
  const addToken = (token: string, part = token) => {
    add(part);
    lastToken = token;
    hasLineBreak = false;
  };
  const hide = (text: string) => " ".repeat(text.length);

  const getCommentEnd = () => {
    if (text.startsWith("//", index)) {
      const end = text.indexOf("\n", index);
      return end === -1 ? text.length : end;
    }
    // Without an end, it is a path with a star between two tags.
    if (index + 2 > lastCommentEnd) return;
    return text.indexOf("*/", index + 2) + 2;
  };

  const openBlock = (newBlock: Block) => {
    blocks.push(block);
    block = newBlock;
  };

  /** Adds a template from the index up to its end or to its next `${`. */
  const addTemplate = () => {
    templatePattern.lastIndex = index + 1;
    let match = templatePattern.exec(text);
    while (match?.[0].startsWith("\\")) {
      match = templatePattern.exec(text);
    }
    if (!match) return false;
    const [end] = match;
    const part = text.slice(index, templatePattern.lastIndex);
    const isWhole = end === "`" && part.startsWith(end);
    addToken(
      end === "`" ? end : "{",
      isWhole ? end + hide(part.slice(2)) + end : hide(part),
    );
    if (end !== "`") {
      openBlock({ isTemplate: true, brackets: 0 });
    }
    return true;
  };

  /** Returns true when a template goes on after the bracket. */
  const readBracket = (token: string) => {
    if (token === "{") {
      openBlock({ brackets: 0 });
    } else if (token === "(" || token === "[") {
      block.brackets++;
    } else if (token === ")" || token === "]") {
      // The text between two tags can have a single one.
      block.brackets = Math.max(0, block.brackets - 1);
    } else if (token === "}") {
      const { isTemplate } = block;
      block = blocks.pop() ?? block;
      return isTemplate;
    }
    return false;
  };

  while (index < text.length) {
    tokenPattern.lastIndex = index;
    const [token = "", space, comment, string] = tokenPattern.exec(text) ?? [];
    if (space) {
      hasLineBreak ||= space.includes("\n");
      add(space);
      continue;
    }
    const commentEnd = comment && getCommentEnd();
    if (commentEnd) {
      comments.push([index, commentEnd]);
      add(hide(text.slice(index, commentEnd)));
      continue;
    }
    if (string) {
      const quote = string.charAt(0);
      addToken(string, quote + hide(string.slice(2)) + quote);
      continue;
    }
    if (token === "`" && addTemplate()) continue;
    if (token === "/" && beforeRegexPattern.test(lastToken)) {
      regexPattern.lastIndex = index;
      const [regex] = regexPattern.exec(text) ?? [];
      if (regex) {
        addToken(regex, hide(regex));
        continue;
      }
    }
    if (readBracket(token) && addTemplate()) continue;
    if (token === "import" || token === "export") {
      const isInside = blocks.length > 0 || block.brackets > 0;
      const isFirst = hasLineBreak || lastToken === ";" || lastToken === "}";
      if (isFirst && !isInside) {
        starts.push(index);
      }
    }
    addToken(token);
  }
  return { code: parts.join(""), starts, comments };
}
