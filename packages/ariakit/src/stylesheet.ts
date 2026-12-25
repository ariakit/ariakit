import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { getSourceFolders, readFolder, readTextFile } from "./files.ts";
import type { Result } from "./protocol.ts";
import { projectPathSchema } from "./protocol.ts";

// A comment, or a string or an address, which can have `/*` in it, such as
// `@source "../emails/*.tsx"`.
const commentPattern =
  /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|url\([^)"'\n]*\)/g;

// The import of Tailwind CSS, or only of its classes. The import of its theme
// alone brings none of our classes.
const importPattern =
  /@import\s*(?:url\(\s*)?["']?tailwindcss(?:\/(?:index|utilities))?(?:\.css)?["')\s;][^;]*;?/g;

// A path in quotes can have spaces and brackets, such as `src/app/(site)`.
const anyImportPattern =
  /@import\s*(?:url\(\s*)?(?:"([^"\n]+)"|'([^'\n]+)'|([^"')\s;]+))/g;

export interface TailwindImport {
  /** The index of the text after the import. */
  end: number;
  hasPrefix: boolean;
}

/** The text without its comments, and with the same length. */
function hideComments(css: string) {
  return css.replace(commentPattern, (match) =>
    match.startsWith("/*") ? " ".repeat(match.length) : match,
  );
}

/** Finds the import of Tailwind CSS in the text of a stylesheet. */
export function findTailwindImport(css: string): TailwindImport | null {
  const match = [...hideComments(css).matchAll(importPattern)].at(-1);
  if (!match) return null;
  const text = match[0].trimEnd();
  return {
    end: match.index + text.length,
    hasPrefix: /\bprefix\(/.test(text),
  };
}

export interface AddStylesheetImportParams {
  /** The text of the stylesheet. */
  css: string;
  /** Its path from the project folder. */
  path: string;
  /** The path of the CSS file to import, also from the project folder. */
  target: string;
}

/**
 * Adds an import directly after the one of Tailwind CSS. A stylesheet that has
 * it stays as it is. Returns null when nothing imports Tailwind CSS.
 */
export function addStylesheetImport({
  css,
  path,
  target,
}: AddStylesheetImportParams) {
  const folder = posix.dirname(path);
  const imports = [...hideComments(css).matchAll(anyImportPattern)];
  const hasImport = imports.some(([, double, single, bare = ""]) => {
    const importedPath = double ?? single ?? bare;
    return posix.join(folder, importedPath) === posix.normalize(target);
  });
  if (hasImport) return css;
  const tailwindImport = findTailwindImport(css);
  if (!tailwindImport) return null;
  const { end } = tailwindImport;
  const start = css.slice(0, end);
  const lineEnd = css.includes("\r\n") ? "\r\n" : "\n";
  const relativePath = posix.relative(folder, target);
  const importPath = relativePath.startsWith(".")
    ? relativePath
    : `./${relativePath}`;
  return [
    start.endsWith(";") ? start : `${start};`,
    lineEnd,
    `@import "${importPath}";`,
    css.slice(end),
  ].join("");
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
 * only one that imports Tailwind CSS. A path from the project folder.
 */
export function getStylesheet(
  project: string,
  chosen: string | undefined,
): Result<string> {
  if (chosen != null) {
    const path = posix.normalize(chosen);
    const css = readTextFile(join(project, path));
    if (css != null && findTailwindImport(css)) {
      return checkPrefix(project, path);
    }
    const found = findStylesheets(project);
    const problem =
      css == null
        ? `There is no file ${path} in the project.`
        : `${path} does not import Tailwind CSS.`;
    const message = found.length
      ? `${problem} These import Tailwind CSS: ${found.join(", ")}.`
      : problem;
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
