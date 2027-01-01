import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import CssSyntaxError from "postcss/lib/css-syntax-error";
import { getCssEnd, readCssNodes } from "./compose/parse-css.ts";
import { getSourceFolders, readFolder, readTextFile } from "./files.ts";
import type { Client, Result } from "./protocol.ts";
import { projectPathSchema, stylesheetPathSchema } from "./protocol.ts";

// Tailwind CSS, or only its classes. Its theme alone brings none of our
// classes.
const tailwindPattern = /^tailwindcss(?:\/(?:index|utilities))?(?:\.css)?$/;

// A path in quotes can have spaces and brackets, such as `src/app/(site)`.
const importPathPattern = /^(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^"')\s]+))/i;

const MARK = "\uFEFF";

interface Statement {
  /** Such as `import`. A rule has none. */
  name?: string;
  /** What follows the name, such as `"tailwindcss" prefix(tw)`. */
  params: string;
  start: number;
  end: number;
}

/**
 * The statements of the stylesheet of a person, up to the first one with a
 * syntax error. An import comes before all rules, so the others do not matter,
 * and Tailwind CSS can read more than a parser of CSS, such as
 * `// color: red;`.
 */
function readStatements(css: string): Statement[] {
  // PostCSS does not count the mark for the byte order.
  const markLength = css.startsWith(MARK) ? 1 : 0;
  const text = css.slice(markLength);
  try {
    return readCssNodes(text).flatMap((node) => {
      if (node.type === "comment") return [];
      const start = (node.source?.start?.offset ?? 0) + markLength;
      const end = getCssEnd(node, text) + markLength;
      if (node.type !== "atrule") return { params: "", start, end };
      return { name: node.name.toLowerCase(), params: node.params, start, end };
    });
  } catch (error) {
    if (!(error instanceof CssSyntaxError) || !text) throw error;
    const { line = 1, column = 1 } = error;
    const lines = text.split("\n", line);
    const lastLine = lines.pop()?.slice(0, column - 1) ?? "";
    const above = [...lines, lastLine].join("\n").slice(0, text.length - 1);
    // The next error can be the start of the rule that has this one.
    return readStatements(css.slice(0, markLength) + above);
  }
}

interface StylesheetImport extends Statement {
  /** As in the stylesheet, such as `./theme.css` or `tailwindcss`. */
  path: string;
}

function findImports(css: string): StylesheetImport[] {
  return readStatements(css).flatMap((statement) => {
    if (statement.name !== "import") return [];
    const [, double, single, bare] =
      importPathPattern.exec(statement.params) ?? [];
    return { ...statement, path: double ?? single ?? bare ?? "" };
  });
}

/** Finds the import of Tailwind CSS in a stylesheet. */
export function findTailwindImport(css: string) {
  // Most stylesheets of a project have none.
  if (!css.includes("tailwindcss")) return;
  return findImports(css).findLast(({ path }) => tailwindPattern.test(path));
}

/**
 * The index of the text after the import of Tailwind CSS. Another file can
 * bring Tailwind CSS too, such as one of a shared package, and then it is the
 * index after the last import. Without an import, it is where one can be.
 */
function getImportEnd(css: string) {
  const found = findTailwindImport(css) ?? findImports(css).at(-1);
  if (found) return found.end;
  let end = css.startsWith(MARK) ? 1 : 0;
  for (const statement of readStatements(css)) {
    // Only these can come before an import. A layer can also be a rule.
    const isList = css[statement.end - 1] === ";";
    if (!isList || !/^(?:charset|layer)$/.test(statement.name ?? "")) break;
    end = statement.end;
  }
  return end;
}

interface PlacedImport extends StylesheetImport {
  /** The path of the file from the project folder. */
  target: string;
}

/**
 * Puts our imports in the order of `styles`. Each one takes the place of
 * another one, so the lines of the person between them stay where they are.
 */
function sortImports(css: string, imports: PlacedImport[], styles: string[]) {
  const order = styles.map((style) => posix.normalize(style));
  const own = imports.filter(({ target }) => order.includes(target));
  const sorted = own.toSorted(
    (a, b) => order.indexOf(a.target) - order.indexOf(b.target),
  );
  let text = css;
  // From the last one, so that the places of the others stay right.
  for (const [index, place] of [...own.entries()].toReversed()) {
    const moved = sorted[index];
    if (!moved || moved === place) continue;
    const statement = css.slice(moved.start, moved.end);
    // The last one of the file can miss its semicolon.
    const end = statement.endsWith(";") ? "" : ";";
    text = text.slice(0, place.start) + statement + end + text.slice(place.end);
  }
  return text;
}

export interface PlaceStylesheetParams {
  /** The text of the stylesheet of the person. */
  css: string;
  /** Its path from the project folder. */
  path: string;
  /**
   * The paths of our CSS files, in the order in which they must be imported.
   */
  styles: string[];
  /** The paths of our CSS files that go away. */
  removed?: string[];
  /**
   * Our theme and our rules for the whole page. Only for the first `add`, and
   * then they belong to the person.
   */
  globals?: string;
}

/**
 * Puts our imports and our theme at the start of the stylesheet of the person,
 * so that their own rules win. Our imports that are there already get the order
 * of a new project, and the others go to their place between them.
 */
export function placeStylesheet({
  css,
  path,
  styles,
  removed = [],
  globals,
}: PlaceStylesheetParams) {
  const eol = css.includes("\r\n") ? "\r\n" : "\n";
  const folder = posix.dirname(path);
  /** The imports, with their paths from the project folder. */
  const readImports = (css: string) =>
    findImports(css).map((found) => ({
      ...found,
      target: posix.join(folder, found.path),
    }));
  let text = css;
  let imports = readImports(css);
  const quoted = imports.find(({ params }) => /^["']/.test(params));
  const quote = quoted?.params.charAt(0) ?? '"';
  for (const { target, start, end } of imports.toReversed()) {
    if (!removed.some((style) => posix.normalize(style) === target)) continue;
    const rest = text.slice(end);
    text = text.slice(0, start) + rest.replace(/^[ \t]*\r?\n/, "");
  }
  if (text !== css) {
    imports = readImports(text);
  }
  /** The text up to an import, which can miss its semicolon at the end. */
  const getStart = (end: number) => {
    const start = text.slice(0, end);
    // Only the mark for the byte order can be there without a statement.
    return start.length < 2 || start.endsWith(";") ? start : `${start};`;
  };
  const setText = (newText: string) => {
    text = newText;
    imports = readImports(text);
  };
  setText(sortImports(text, imports, styles));
  for (const [index, style] of styles.entries()) {
    const find = (paths: string[]) => {
      const targets = new Set(paths.map((path) => posix.normalize(path)));
      return imports.filter(({ target }) => targets.has(target));
    };
    if (find([style]).length) continue;
    const before = find(styles.slice(0, index)).at(-1);
    const [after] = find(styles.slice(index + 1));
    const relativePath = posix.relative(folder, style);
    const importPath = relativePath.startsWith(".")
      ? relativePath
      : `./${relativePath}`;
    const line = `@import ${quote}${importPath}${quote};`;
    if (!before && after) {
      const { start } = after;
      setText(text.slice(0, start) + line + eol + text.slice(start));
      continue;
    }
    const end = before?.end ?? getImportEnd(text);
    const start = getStart(end);
    const rest = text.slice(end);
    setText(
      start.length < 2 ? start + line + eol + rest : start + eol + line + rest,
    );
  }
  if (!globals) return text;
  const end = imports.at(-1)?.end ?? 0;
  const block = globals.replace(/\r?\n/g, eol);
  const rest = text.slice(end).replace(/^\s*/, "");
  const parts = [getStart(end), block, ...(rest ? [rest] : [])];
  return `${parts.join(eol + eol).trimEnd()}${eol}`;
}

function readTailwindImport(project: string, path: string) {
  const css = readTextFile(join(project, path));
  return css == null ? undefined : findTailwindImport(css);
}

/** All stylesheets of a project that import Tailwind CSS. */
function findStylesheets(project: string) {
  const found: string[] = [];
  const visit = (folder: string) => {
    const path = join(project, folder);
    const files = readFolder(path)
      .map((entry) => entry.name)
      .filter((name) => name.endsWith(".css"))
      .map((name) => posix.join(folder, name));
    found.push(...files.filter((file) => readTailwindImport(project, file)));
    for (const name of getSourceFolders(path)) {
      // Another package of a monorepo is another project.
      if (existsSync(join(path, name, "package.json"))) continue;
      visit(posix.join(folder, name));
    }
  };
  visit("");
  return found.sort();
}

function getCssFailure(message: string, found: string[]) {
  return { ok: false, code: "CSS", message, data: { found } } as const;
}

/** Our classes have no prefix. */
function checkPrefix(project: string, path: string): Result<string> {
  const { params = "" } = readTailwindImport(project, path) ?? {};
  if (!/\bprefix\(/.test(params)) return { ok: true, value: path };
  const message = `${path} gives the classes of Tailwind CSS a prefix, and our files have none.`;
  const data = { missing: ["tailwindcss without a prefix"] };
  return { ok: false, code: "REQUIREMENT", message, data };
}

/**
 * The stylesheet that gets our styles: the one that the person chose, or the
 * only one that imports Tailwind CSS. A path from the project folder. The one
 * of the person can get Tailwind CSS from another file, such as one of a shared
 * package, so only its name shows that it is a stylesheet.
 */
export function getStylesheet(
  project: string,
  chosen: string | undefined,
  client: Client = "cli",
): Result<string> {
  if (chosen != null) {
    const path = posix.normalize(chosen);
    const isStylesheet = stylesheetPathSchema.safeParse(path).success;
    if (isStylesheet && readTextFile(join(project, path)) != null) {
      return checkPrefix(project, path);
    }
    const message = isStylesheet
      ? `There is no file ${path} in the project.`
      : `${path} is not a CSS file.`;
    // An agent looks for another one itself.
    const found = client === "mcp" ? [] : findStylesheets(project);
    return getCssFailure(message, found);
  }
  const found = findStylesheets(project);
  const [path] = found;
  if (!path) return getCssFailure("No stylesheet imports Tailwind CSS.", found);
  if (found.length > 1) {
    const message = `More than one stylesheet imports Tailwind CSS: ${found.join(", ")}.`;
    return getCssFailure(message, found);
  }
  if (!projectPathSchema.safeParse(path).success) {
    // `ariakit.json` cannot have each path.
    const message = `The path of the stylesheet has a character that is not allowed: ${path}`;
    return getCssFailure(message, found);
  }
  return checkPrefix(project, path);
}
