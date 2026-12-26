/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

import fs from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { ts } from "ts-morph";
import { removeFrameworkSuffix } from "./framework.ts";
import { isPlusFile } from "./plus-folder.ts";

// The code panel shows the files of the private package @ariakit/ui as files of
// the example, so that people can copy all the code that the example needs. The
// ones that need Ariakit Plus have the same folders in app/src/plus/ui. The
// folder comes from the path of a file, because a version for the CLI can come
// from another checkout.
const INLINED_SOURCE_PATTERN =
  /^(?<sourceDir>(?<rootDir>.*[\\/])(?:packages[\\/]ariakit-ui[\\/]src|app[\\/]src[\\/]plus[\\/]ui))[\\/]/;
const STYLE_COMPONENT_SUFFIX = ".ariakit.react.tsx";
const UTILS_FILE_NAME = "utils.ts";

/** The name of the generated CSS file that imports all the shown CSS. */
export const CSS_ENTRY_FILE_NAME = "index.css";

export interface InlineOptions {
  /**
   * Whether the example uses style components. Then each style recipe file goes
   * at the top of the style component file with the same name.
   */
  styleComponents: boolean;
  /**
   * Whether each util stays a file of its own, as the CLI copies them into a
   * project. Then two examples never have different files with the same name. A
   * style recipe that our server code calls also stays apart, because the file
   * of its component is for the client.
   */
  separateFiles?: boolean;
}

interface InlinedPath {
  sourceDir: string;
  folder: string;
  name: string;
  stem: string;
}

/**
 * Whether a file is a source file of the inlined package.
 */
export function isInlinedFile(id: string) {
  return INLINED_SOURCE_PATTERN.test(id);
}

function getInlinedDirs(id: string) {
  const { sourceDir, rootDir } = INLINED_SOURCE_PATTERN.exec(id)?.groups ?? {};
  if (!sourceDir || !rootDir) {
    throw new Error(`${id} is not a file of @ariakit/ui`);
  }
  return { sourceDir, freeDir: join(rootDir, "packages/ariakit-ui/src") };
}

function getInlinedSourceDir(id: string) {
  return getInlinedDirs(id).sourceDir;
}

/** The CSS file that every example with style recipes needs first. */
export function getInlinedBaseCssFile(id: string) {
  return join(getInlinedDirs(id).freeDir, "styles/ui.css");
}

/**
 * Whether a file is a style recipe file or a CSS file of the inlined package.
 */
export function isInlinedStyleFile(id: string) {
  return isInlinedFile(id) && parseInlinedPath(id).folder === "styles";
}

function parseInlinedPath(id: string): InlinedPath {
  const sourceDir = getInlinedSourceDir(id);
  const path = relative(sourceDir, id);
  const name = basename(path);
  const stem = name
    .replace(STYLE_COMPONENT_SUFFIX, "")
    .replace(/\.(tsx?|css)$/, "");
  return { sourceDir, folder: dirname(path), name, stem };
}

function getStyleComponentFile(sourceDir: string, stem: string) {
  return join(sourceDir, "components", `${stem}${STYLE_COMPONENT_SUFFIX}`);
}

function getStyleRecipeFile(sourceDir: string, stem: string) {
  return join(sourceDir, "styles", `${stem}.ts`);
}

/**
 * Returns the name that the code panel shows for a file of the inlined package.
 * All files are flat, next to the example files:
 *
 * - `components/button.ariakit.react.tsx` and `styles/button.ts` →
 *   `button.tsx`, or `button.ts` for the style recipe file of an example
 *   without style components
 * - `utils/keys.ts` and `react-utils/is-iterable.ts` → `utils.ts`
 * - `utils/highlight.server.ts` → `highlight.server.ts`
 * - `styles/button.css` → `button.css`
 *
 * The utils that need Ariakit Plus keep their own names, so that `utils.ts` has
 * only free ones.
 *
 * With `separateFiles`, the utils keep their own names, such as `keys.ts`, and
 * the style recipe file of a component that a server file needs becomes
 * `layer.styles.ts`.
 */
export function getInlinedFileName(id: string, options: InlineOptions) {
  const { sourceDir, folder, name, stem } = parseInlinedPath(id);
  if (folder === "components") return `${stem}.tsx`;
  if (folder === "styles" && name.endsWith(".ts")) {
    if (!options.styleComponents) return name;
    if (!fs.existsSync(getStyleComponentFile(sourceDir, stem))) return name;
    if (options.separateFiles && getServerFiles(sourceDir).has(id)) {
      return `${stem}.styles.ts`;
    }
    return `${stem}.tsx`;
  }
  if (options.separateFiles) return removeFrameworkSuffix(name);
  // Server-only utils stay apart, so that browser code never imports them.
  if (/\.server\.tsx?$/.test(name)) return name;
  if (isPlusFile(id)) return removeFrameworkSuffix(name);
  if (folder === "utils" || folder === "react-utils") return UTILS_FILE_NAME;
  return name;
}

/** Whether an import or export disappears when the types do. */
export function isTypeImport(node: ts.Node) {
  if (ts.isImportTypeNode(node)) return true;
  if (ts.isExportDeclaration(node)) return node.isTypeOnly;
  if (!ts.isImportDeclaration(node)) return false;
  return !!node.importClause?.isTypeOnly;
}

// By source folder. The files do not change while a version is built.
const serverFiles = new Map<string, Set<string>>();

/**
 * Returns the files of the inlined package that run on the server: the
 * `.server.ts` files and everything that they import, without types.
 */
function getServerFiles(sourceDir: string) {
  const previous = serverFiles.get(sourceDir);
  if (previous) return previous;
  const paths = fs.globSync("**/*.server.ts", { cwd: sourceDir });
  const files = new Set(paths.map((path) => join(sourceDir, path)));
  // A set also visits what the loop adds.
  for (const file of files) {
    const { statements } = parseCode(file, fs.readFileSync(file, "utf8"));
    for (const statement of statements) {
      if (isTypeImport(statement)) continue;
      const specifier = getModuleSpecifier(statement);
      if (!specifier?.startsWith(".")) continue;
      files.add(join(dirname(file), specifier));
    }
  }
  serverFiles.set(sourceDir, files);
  return files;
}

/**
 * Returns the files of the inlined package that are in one shown file with the
 * given file, also when no import reaches them. A shown style component file,
 * such as `button.tsx`, then has the same code in every example.
 */
export function getInlinedCompanionFiles(id: string, options: InlineOptions) {
  if (!options.styleComponents) return [];
  const { sourceDir, folder, name, stem } = parseInlinedPath(id);
  const fileName = getInlinedFileName(id, options);
  const isCompanion = (file: string) =>
    getInlinedFileName(file, options) === fileName;
  if (folder === "components") {
    const files = existingFiles(getStyleRecipeFile(sourceDir, stem));
    return files.filter(isCompanion);
  }
  if (folder === "styles" && name.endsWith(".ts")) {
    const files = existingFiles(getStyleComponentFile(sourceDir, stem));
    return files.filter(isCompanion);
  }
  return [];
}

/**
 * Returns the CSS file of a style recipe file, if it has one.
 */
export function getInlinedCssFile(id: string) {
  const { sourceDir, folder, name, stem } = parseInlinedPath(id);
  if (folder !== "styles") return;
  if (!name.endsWith(".ts")) return;
  return existingFiles(join(sourceDir, "styles", `${stem}.css`))[0];
}

function existingFiles(...files: string[]) {
  return files.filter((file) => fs.existsSync(file));
}

/**
 * Points the file names in the comments of a CSS file of the inlined package,
 * such as `button.ts` or `button-group.ariakit.react.tsx`, to the shown files.
 */
export function getInlinedCssContent(
  id: string,
  content: string,
  options: InlineOptions,
) {
  // The comment of a private file can also name a free one.
  const { sourceDir, freeDir } = getInlinedDirs(id);
  const result = content
    .replace(/\b([\w-]+)\.ariakit\.react\.tsx\b/g, "$1.tsx")
    .replace(/\b([\w-]+)\.ts\b/g, (match, stem: string) => {
      const [file] = existingFiles(
        getStyleRecipeFile(sourceDir, stem),
        getStyleRecipeFile(freeDir, stem),
      );
      if (!file) return match;
      return getInlinedFileName(file, options);
    });
  return result.replace(/^\/\*[\s\S]*?\*\//, wrapLongCommentParagraphs);
}

const MAX_LINE_LENGTH = 80;

/**
 * Wraps again each paragraph of a CSS comment that has a line longer than 80
 * characters, such as after `button.ts` becomes `button.tsx`. Other paragraphs
 * and the lines of code examples, such as `@import` lines, keep their lines.
 */
function wrapLongCommentParagraphs(comment: string) {
  const paragraphs = comment.split(/\n(?:[ \t]*\n)+/);
  return paragraphs
    .map((paragraph, index) => {
      const lines = paragraph.split("\n");
      if (lines.every((line) => line.length <= MAX_LINE_LENGTH)) {
        return paragraph;
      }
      if (lines.some((line) => /^\s*@/.test(line))) return paragraph;
      const first = index === 0;
      const last = index === paragraphs.length - 1;
      let text = paragraph;
      if (first) {
        text = text.replace(/^\/\*/, "");
      }
      if (last) {
        text = text.replace(/\*\/$/, "");
      }
      const words = text.split(/\s+/).filter(Boolean);
      if (last) {
        words.push("*/");
      }
      const wrapped: string[] = [];
      let line = first ? "/*" : "  ";
      for (const word of words) {
        if (`${line} ${word}`.length > MAX_LINE_LENGTH && line.trim()) {
          wrapped.push(line);
          line = "  ";
        }
        line = `${line} ${word}`;
      }
      wrapped.push(line);
      return wrapped.join("\n");
    })
    .join("\n\n");
}

/**
 * Returns the generated CSS file that imports Tailwind CSS and then the given
 * shown CSS files, in the order in which they can use each other.
 */
export function getCssEntryContent(cssFileNames: string[]) {
  return [
    "/* The styles of this example. Import this file in your app. If your app",
    '   already imports "tailwindcss", put the other imports after that one. */',
    '@import "tailwindcss";',
    ...cssFileNames.map((name) => `@import "./${name}";`),
    "",
  ].join("\n");
}

export interface InlinedPart {
  id: string;
  content: string;
  /** The files that the import specifiers of this part resolve to. */
  imports: Record<string, string>;
}

interface NamedImport {
  imported: string;
  typeOnly: boolean;
}

interface ModuleImports {
  named: Map<string, NamedImport>;
  // The local name of each namespace import, with whether it is type-only.
  namespaces: Map<string, boolean>;
  defaults: Set<string>;
}

interface TopLevelNames {
  add: (name: string, owner: string) => void;
}

// Keeps the owner of each top-level name of a merged file, so that two parts
// can't declare the same name. The owner is a part or one import binding.
function createTopLevelNames(fileName: string): TopLevelNames {
  const owners = new Map<string, string>();
  return {
    add(name, owner) {
      const previous = owners.get(name);
      if (previous && previous !== owner) {
        throw new Error(
          `The shown file ${fileName} would have two top-level ${name} names, from ${previous} and ${owner}. Rename one of them.`,
        );
      }
      owners.set(name, owner);
    },
  };
}

function createModuleImports(): ModuleImports {
  return { named: new Map(), namespaces: new Map(), defaults: new Set() };
}

function getBindingNames(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) => {
    if (ts.isOmittedExpression(element)) return [];
    return getBindingNames(element.name);
  });
}

/** Returns the names that a top-level statement declares. */
export function getDeclaredNames(statement: ts.Statement) {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.flatMap((declaration) =>
      getBindingNames(declaration.name),
    );
  }
  const isNamedDeclaration =
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isEnumDeclaration(statement) ||
    ts.isModuleDeclaration(statement);
  if (!isNamedDeclaration) return [];
  if (!statement.name || !ts.isIdentifier(statement.name)) return [];
  return [statement.name.text];
}

function getModuleSpecifier(node: ts.Statement) {
  if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) return;
  const specifier = node.moduleSpecifier;
  if (!specifier || !ts.isStringLiteral(specifier)) return;
  return specifier.text;
}

interface AddImportParams {
  imports: Map<string, ModuleImports>;
  statement: ts.ImportDeclaration;
  specifier: string;
  names?: TopLevelNames;
}

function addImport({ imports, statement, specifier, names }: AddImportParams) {
  const entry = imports.get(specifier) ?? createModuleImports();
  imports.set(specifier, entry);
  const clause = statement.importClause;
  if (!clause) return;
  // import type { A } or import { type A }
  const clauseTypeOnly = clause.isTypeOnly;
  if (clause.name) {
    entry.defaults.add(clause.name.text);
    names?.add(clause.name.text, `the default import of ${specifier}`);
  }
  const bindings = clause.namedBindings;
  if (!bindings) return;
  if (ts.isNamespaceImport(bindings)) {
    const name = bindings.name.text;
    // A value import also covers a type import of the same name.
    const previous = entry.namespaces.get(name) ?? true;
    entry.namespaces.set(name, previous && clauseTypeOnly);
    names?.add(name, `the namespace import of ${specifier}`);
    return;
  }
  for (const element of bindings.elements) {
    const local = element.name.text;
    const imported = element.propertyName?.text ?? local;
    const typeOnly = clauseTypeOnly || element.isTypeOnly;
    const previous = entry.named.get(local);
    names?.add(local, `the ${imported} import of ${specifier}`);
    entry.named.set(local, {
      imported,
      typeOnly: previous ? previous.typeOnly && typeOnly : typeOnly,
    });
  }
}

function printImportList(names: Array<[string, NamedImport]>) {
  // The source files sort the names without case, such as { Fragment, useId }.
  const collator = new Intl.Collator("en", { sensitivity: "base" });
  return names
    .sort(([a], [b]) => collator.compare(a, b))
    .map(([local, { imported }]) =>
      imported === local ? local : `${imported} as ${local}`,
    )
    .join(", ");
}

function printImports(specifier: string, entry: ModuleImports) {
  const from = JSON.stringify(specifier);
  const lines: string[] = [];
  for (const [name, typeOnly] of entry.namespaces) {
    lines.push(`import ${typeOnly ? "type " : ""}* as ${name} from ${from};`);
  }
  for (const name of entry.defaults) {
    lines.push(`import ${name} from ${from};`);
  }
  const named = [...entry.named];
  const types = named.filter(([, value]) => value.typeOnly);
  const values = named.filter(([, value]) => !value.typeOnly);
  // The repository writes type imports apart from value imports.
  if (types.length) {
    lines.push(`import type { ${printImportList(types)} } from ${from};`);
  }
  if (values.length) {
    lines.push(`import { ${printImportList(values)} } from ${from};`);
  }
  if (!lines.length) {
    lines.push(`import ${from};`);
  }
  return lines.join("\n");
}

export function parseCode(fileName: string, content: string) {
  return ts.createSourceFile(
    fileName,
    content,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

/**
 * Joins the import declarations that import from the same module into one
 * declaration, or one for types and one for values. After the code panel points
 * imports to the shown files, an example that imported a style recipe and its
 * style component can import twice from `./button.tsx`.
 */
export function mergeDuplicateImports(fileName: string, content: string) {
  const file = parseCode(fileName, content);
  const declarations = new Map<string, ts.ImportDeclaration[]>();
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const specifier = getModuleSpecifier(statement);
    if (!specifier) continue;
    const list = declarations.get(specifier) ?? [];
    list.push(statement);
    declarations.set(specifier, list);
  }
  const edits: Array<{ start: number; end: number; text: string }> = [];
  for (const [specifier, list] of declarations) {
    const [first, ...rest] = list;
    if (!first || !rest.length) continue;
    const imports = new Map<string, ModuleImports>();
    for (const statement of list) {
      addImport({ imports, statement, specifier });
    }
    const entry = imports.get(specifier);
    if (!entry) continue;
    const text = printImports(specifier, entry);
    edits.push({ start: first.getStart(), end: first.getEnd(), text });
    for (const statement of rest) {
      // Remove the declaration with its line, and keep its comments.
      const end = content.indexOf("\n", statement.getEnd());
      edits.push({
        start: statement.getStart(),
        end: end < 0 ? statement.getEnd() : end + 1,
        text: "",
      });
    }
  }
  let result = content;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }
  return result;
}

/**
 * Orders the parts of a merged file so that a part comes after the parts that
 * it imports, which it can read while it loads. Style recipe files come first,
 * then the other files in path order.
 */
function orderParts(parts: InlinedPart[]) {
  const ids = new Set(parts.map((part) => part.id));
  const byId = new Map(parts.map((part) => [part.id, part]));
  const rank = (part: InlinedPart) =>
    parseInlinedPath(part.id).folder === "styles" ? 0 : 1;
  const sorted = [...parts].sort(
    (a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id),
  );
  const ordered: InlinedPart[] = [];
  const visited = new Set<string>();
  const visit = (part: InlinedPart) => {
    if (visited.has(part.id)) return;
    visited.add(part.id);
    for (const target of Object.values(part.imports)) {
      if (!ids.has(target)) continue;
      const dependency = byId.get(target);
      if (!dependency) continue;
      visit(dependency);
    }
    ordered.push(part);
  };
  for (const part of sorted) {
    visit(part);
  }
  return ordered;
}

interface MergeInlinedFilesParams {
  fileName: string;
  parts: InlinedPart[];
  getFileName: (id: string) => string;
}

/**
 * Merges the source files of the inlined package that the code panel shows as
 * one file, such as a style recipe file and its style component file. Imports
 * point to the shown files, and imports between the merged parts go away.
 * Throws when two parts declare the same top-level name.
 */
export function mergeInlinedFiles({
  fileName,
  parts,
  getFileName,
}: MergeInlinedFilesParams) {
  const names = createTopLevelNames(fileName);
  const imports = new Map<string, ModuleImports>();
  const bodies: string[] = [];
  const getShownSpecifier = (part: InlinedPart, specifier: string) => {
    const target = part.imports[specifier];
    if (!target) return specifier;
    return `./${getFileName(target)}`;
  };
  for (const part of orderParts(parts)) {
    if (fileName === UTILS_FILE_NAME && part.id.endsWith(".tsx")) {
      throw new Error(
        `The shown file ${fileName} can't contain JSX from ${part.id}. Move the JSX to a style component file.`,
      );
    }
    const file = parseCode(part.id, part.content);
    const owner = relative(getInlinedSourceDir(part.id), part.id);
    let body = "";
    for (const statement of file.statements) {
      if (!ts.isImportDeclaration(statement)) {
        body += getStatementText({ file, statement, part, getShownSpecifier });
        for (const name of getDeclaredNames(statement)) {
          names.add(name, owner);
        }
        continue;
      }
      const leadingComments = ts.getLeadingCommentRanges(
        file.text,
        statement.getFullStart(),
      );
      if (leadingComments?.length) {
        throw new Error(
          `The code panel would drop the comment above an import in ${owner}. Move the comment below the imports.`,
        );
      }
      const specifier = getModuleSpecifier(statement);
      if (!specifier) continue;
      const shownSpecifier = getShownSpecifier(part, specifier);
      if (shownSpecifier === `./${fileName}`) {
        assertPlainSelfImport(statement, owner);
        continue;
      }
      addImport({ imports, statement, specifier: shownSpecifier, names });
    }
    body += file.text.slice(file.endOfFileToken.getFullStart());
    bodies.push(body.trim());
  }
  const importLines = [...imports].map(([specifier, entry]) =>
    printImports(specifier, entry),
  );
  return `${importLines.join("\n")}\n\n${bodies.join("\n\n")}\n`;
}

interface GetStatementTextParams {
  file: ts.SourceFile;
  statement: ts.Statement;
  part: InlinedPart;
  getShownSpecifier: (part: InlinedPart, specifier: string) => string;
}

// Returns the text of a statement with its comments, with the module specifier
// of an export declaration pointing to the shown file.
function getStatementText({
  file,
  statement,
  part,
  getShownSpecifier,
}: GetStatementTextParams) {
  const text = file.text.slice(statement.getFullStart(), statement.getEnd());
  if (!ts.isExportDeclaration(statement)) return text;
  const specifier = getModuleSpecifier(statement);
  if (!specifier || !statement.moduleSpecifier) return text;
  const shownSpecifier = getShownSpecifier(part, specifier);
  if (shownSpecifier === specifier) return text;
  const start = statement.moduleSpecifier.getStart() - statement.getFullStart();
  const end = statement.moduleSpecifier.getEnd() - statement.getFullStart();
  return `${text.slice(0, start)}${JSON.stringify(shownSpecifier)}${text.slice(end)}`;
}

// After the merge, the bindings of an import between two parts are the
// declarations of the other part, so the import can't rename them.
function assertPlainSelfImport(statement: ts.ImportDeclaration, owner: string) {
  const clause = statement.importClause;
  const bindings = clause?.namedBindings;
  const renamed =
    !!clause?.name ||
    (bindings && ts.isNamespaceImport(bindings)) ||
    (bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((element) => element.propertyName));
  if (!renamed) return;
  throw new Error(
    `${owner} imports a file that the code panel merges with it under another name. Import the names as they are.`,
  );
}

/**
 * Returns a loop of imports between the given shown files, or undefined. A
 * merged file that reads an import while it loads can throw in a loop, such as
 * `extend: [button]` in `carousel.tsx` when `button.tsx` loads first.
 */
export function findImportCycle(edges: Map<string, Set<string>>) {
  const done = new Set<string>();
  const stack: string[] = [];
  const visit = (node: string): string[] | undefined => {
    const index = stack.indexOf(node);
    if (index >= 0) return [...stack.slice(index), node];
    if (done.has(node)) return;
    stack.push(node);
    for (const target of edges.get(node) ?? []) {
      const cycle = visit(target);
      if (cycle) return cycle;
    }
    stack.pop();
    done.add(node);
    return;
  };
  for (const node of [...edges.keys()].sort()) {
    const cycle = visit(node);
    if (cycle) return cycle;
  }
  return;
}
