import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { getSourceFolders, readFolder, readTextFile } from "./files.ts";
import { hideCssComments, hideCssTexts } from "./place-files.ts";
import type { Client, Result } from "./protocol.ts";
import { projectPathSchema, stylesheetPathSchema } from "./protocol.ts";

// The import of Tailwind CSS, or only of its classes. The import of its theme
// alone brings none of our classes.
const importPattern =
  /@import\s*(?:url\(\s*)?["']?tailwindcss(?:\/(?:index|utilities))?(?:\.css)?["')\s;][^;]*;?/g;

// A path in quotes can have spaces and brackets, such as `src/app/(site)`.
const anyImportPattern =
  /@import\s*(?:url\(\s*)?(?:"([^"\n]+)"|'([^'\n]+)'|([^"')\s;]+))/g;

// A complete import, in a text without strings and addresses.
const importStatementPattern = /@import\b[^;]*;?/g;

// What can come before an import: the mark for the byte order, `@charset`, and
// a list of layers.
const headPattern = /^\uFEFF?(?:\s*@(?:charset|layer)\b[^{;]*;)*/;

export interface TailwindImport {
  /** The index of the text after the import. */
  end: number;
  hasPrefix: boolean;
}

/** Finds the import of Tailwind CSS in the text of a stylesheet. */
export function findTailwindImport(css: string): TailwindImport | null {
  const match = [...hideCssComments(css).matchAll(importPattern)].at(-1);
  if (!match) return null;
  const text = match[0].trimEnd();
  return {
    end: match.index + text.length,
    hasPrefix: /\bprefix\(/.test(text),
  };
}

/**
 * The index of the text after the import of Tailwind CSS. Another file can
 * bring Tailwind CSS too, such as one of a shared package, and then it is the
 * index after the last import. Without an import, it is where one can be.
 */
function getImportEnd(css: string) {
  const tailwindImport = findTailwindImport(css);
  if (tailwindImport) return tailwindImport.end;
  const text = hideCssTexts(css);
  const match = [...text.matchAll(importStatementPattern)].at(-1);
  if (match) return match.index + match[0].trimEnd().length;
  return headPattern.exec(text)?.[0].length ?? 0;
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

interface StylesheetImport {
  /** The path from the project folder. */
  target: string;
  start: number;
  end: number;
}

/** The imports of files in a stylesheet, without the ones of packages. */
function findImports(css: string, path: string): StylesheetImport[] {
  const texts = hideCssTexts(css);
  const folder = posix.dirname(path);
  return [...texts.matchAll(importStatementPattern)].map((match) => {
    const start = match.index;
    const end = start + match[0].trimEnd().length;
    const [, double, single, bare = ""] =
      [
        ...hideCssComments(css).slice(start, end).matchAll(anyImportPattern),
      ][0] ?? [];
    return { target: posix.join(folder, double ?? single ?? bare), start, end };
  });
}

/**
 * Puts our imports and our theme at the start of the stylesheet of the person,
 * so that their own rules win. An import that is there already stays where it
 * is, and the others go to their place between our own ones.
 */
export function placeStylesheet({
  css,
  path,
  styles,
  removed = [],
  globals,
}: PlaceStylesheetParams) {
  const eol = css.includes("\r\n") ? "\r\n" : "\n";
  const [, quote = '"'] = /^@import\s+(["'])/m.exec(css) ?? [];
  const folder = posix.dirname(path);
  let text = css;
  for (const { target, start, end } of findImports(css, path).reverse()) {
    if (!removed.some((style) => posix.normalize(style) === target)) continue;
    const rest = text.slice(end);
    text = text.slice(0, start) + rest.replace(/^[ \t]*\r?\n/, "");
  }
  for (const [index, style] of styles.entries()) {
    const imports = findImports(text, path);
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
      text = text.slice(0, start) + line + eol + text.slice(start);
      continue;
    }
    const end = before?.end ?? getImportEnd(text);
    const start = text.slice(0, end);
    const rest = text.slice(end);
    // Only the mark for the byte order can be there without a statement.
    text =
      start.length < 2
        ? `${start}${line}${eol}${rest}`
        : [start, start.endsWith(";") ? "" : ";", eol, line, rest].join("");
  }
  if (!globals) return text;
  const end = Math.max(0, ...findImports(text, path).map(({ end }) => end));
  const block = globals.replaceAll("\n", eol);
  const rest = text.slice(end).replace(/^\s*/, "");
  const parts = [text.slice(0, end), block, ...(rest ? [rest] : [])];
  return `${parts.join(eol + eol).trimEnd()}${eol}`;
}

function readTailwindImport(project: string, path: string) {
  const css = readTextFile(join(project, path));
  return css == null ? null : findTailwindImport(css);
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
  if (!readTailwindImport(project, path)?.hasPrefix) {
    return { ok: true, value: path };
  }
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
