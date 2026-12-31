/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

import { createHash } from "node:crypto";
import fs from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve as resolveImportMeta } from "import-meta-resolve";
import { format } from "oxfmt";
import type { FormatConfig } from "oxfmt";
import { readPackageUpSync } from "read-package-up";
import { ts } from "ts-morph";
import type { Plugin } from "vite";
import type { VitestPluginContext } from "vitest/node";
import {
  getFramework,
  getFrameworkByFilename,
  removeFrameworkSuffix,
} from "./framework.ts";
import {
  findNestedRouteFiles,
  findSiblingConventionFiles,
  getNextjsEntryFile,
  isNextjsConventionFile,
} from "./nextjs.ts";
import { isInDirectory } from "./path.ts";
import {
  isFreeFile,
  isPlusFile,
  isSandboxFile,
  PLUS_DIR,
} from "./plus-folder.ts";
import { getPreviewCode, getPreviewCodeLines } from "./preview-code.ts";
import { COMPONENTS_PREVIEW_KIND } from "./preview-config.ts";
import { getPreviewIdFromDir, isPlusPreview } from "./preview-discovery.ts";
import type { ResolvedPreviewRoot } from "./preview-discovery.ts";
import { getComponentCode } from "./source-component.ts";
import {
  findImportCycle,
  getInlinedCompanionFiles,
  getInlinedBaseCssFile,
  getInlinedCssContent,
  getInlinedCssFile,
  getInlinedFileName,
  getInlinedFilePath,
  isInlinedFile,
  isInlinedStyleFile,
  mergeDuplicateImports,
  mergeInlinedFiles,
} from "./source-inline.ts";
import type { InlineOptions, InlinedPart } from "./source-inline.ts";

// ============================================================================
// Regex Patterns
// ============================================================================

// Shared quoted path fragment to capture module specifiers and preserve quote
// type. Supports single quotes, double quotes, and template literals (without
// interpolation).
const PATH_QUOTED = String.raw`(?:'(?<single>[^']+)'|"(?<double>[^"]+)"|\`(?<template>(?:[^\`$]|\$(?!\{))+?)\`)`;
const FROM_CLAUSE = String.raw`\s+from\s+${PATH_QUOTED}`;
const IMPORT_ATTRIBUTES = String.raw`(?<attributes>\s+(?:with|assert)\s+\{[\s\S]*?\})?`;

// Import patterns
const IMPORT_SIDE_EFFECT = new RegExp(
  String.raw`import\s+${PATH_QUOTED}${IMPORT_ATTRIBUTES}[\t ]*;?`,
  "g",
);
const IMPORT_NAMED = new RegExp(
  String.raw`import\s+(?!type\b)\{[\s\S]*?\}${FROM_CLAUSE}${IMPORT_ATTRIBUTES}[\t ]*;?`,
  "g",
);
const IMPORT_FROM_ANY = new RegExp(
  String.raw`import\s+(?!type\b)[^;]*?${FROM_CLAUSE}${IMPORT_ATTRIBUTES}[\t ]*;?`,
  "g",
);
const IMPORT_TYPE_NAMED = new RegExp(
  String.raw`import\s+type\s+\{[\s\S]*?\}${FROM_CLAUSE}${IMPORT_ATTRIBUTES}[\t ]*;?`,
  "g",
);
const IMPORT_TYPE_NAMESPACE = new RegExp(
  String.raw`import\s+type\s+\*\s+as\s+[^;]*?${FROM_CLAUSE}${IMPORT_ATTRIBUTES}[\t ]*;?`,
  "g",
);
const IMPORT_DYNAMIC = new RegExp(
  String.raw`\bimport\s*\(\s*${PATH_QUOTED}\s*\)`,
  "g",
);

// Export patterns
const EXPORT_FROM_NAMED = new RegExp(
  String.raw`export\s+\{[\s\S]*?\}${FROM_CLAUSE}`,
  "g",
);
const EXPORT_TYPE_NAMED = new RegExp(
  String.raw`export\s+type\s+\{[\s\S]*?\}${FROM_CLAUSE}`,
  "g",
);
const EXPORT_FROM_ALL = new RegExp(
  String.raw`export\s+\*[^;]*?${FROM_CLAUSE}`,
  "g",
);

// ============================================================================
// Types
// ============================================================================

export interface SourceFile {
  id: string;
  content: string;
  /**
   * External runtime dependencies referenced by this file, keyed by package
   * name with the resolved version as value.
   */
  dependencies?: Record<string, string>;
  /**
   * External dev-only dependencies (currently only @types/*) referenced by this
   * file, keyed by package name with the resolved version as value.
   */
  devDependencies?: Record<string, string>;
}

/** The code of a `?source` module, which the panel of a preview card shows. */
export interface Source {
  /** The preview id, such as `dialog/side-sheet`. */
  name: string;
  /** The name of the entry file as it shows, such as `index.tsx`. */
  fileName: string;
  /**
   * The code of the entry file. It imports the UI components from a folder next
   * to it, such as `./ui/button.tsx`. The CLI can write other paths, which
   * depend on the example and on the project.
   */
  code: string;
  /**
   * The number of lines of code that needs Ariakit Plus. Then `code` is empty,
   * so no part of the site can have it by accident. The panel asks the server
   * for it.
   */
  plusLines?: number;
  /**
   * The code that a component page shows, which has only the elements of the
   * example, without imports and styles. Only an example of a component page
   * has it.
   */
  componentCode?: string;
}

/** All files of an example and their packages, for a version of the CLI. */
export interface CollectedSource {
  /**
   * Dependencies of the source. The key is the name of the dependency and the
   * value is the version.
   */
  dependencies: Record<string, string>;
  /**
   * Development dependencies of the source. The key is the name of the
   * dependency and the value is the version.
   */
  devDependencies: Record<string, string>;
  /**
   * Original unmodified files keyed by absolute id. The files of the inlined
   * package aren't here, because each source would hold a copy of them.
   */
  sources: Record<string, SourceFile>;
  /**
   * Files referenced by the source code where the key is the final relative
   * path to the file.
   */
  files: Record<string, SourceFile>;
}

export type ImportPathType =
  | "import"
  | "import-type"
  | "import-dynamic"
  | "export"
  | "export-type"
  | "export-all";

// Central registry of patterns and their classification
const PATTERNS: Array<[RegExp, ImportPathType]> = [
  [IMPORT_TYPE_NAMED, "import-type"],
  [IMPORT_TYPE_NAMESPACE, "import-type"],
  [IMPORT_DYNAMIC, "import-dynamic"],
  [IMPORT_FROM_ANY, "import"],
  [IMPORT_SIDE_EFFECT, "import"],
  [EXPORT_FROM_NAMED, "export"],
  [EXPORT_TYPE_NAMED, "export-type"],
  [EXPORT_FROM_ALL, "export-all"],
];

// ============================================================================
// Module Path Extraction Helpers
// ============================================================================

/**
 * Extracts the module path from regex match groups (single/double/template).
 */
function getPathFromGroups(
  groups: RegExpExecArray["groups"],
): string | undefined {
  return groups?.single ?? groups?.double ?? groups?.template;
}

/**
 * Determines the quote character used in regex match groups. Defaults to double
 * quote if no match found.
 */
function getQuoteFromGroups(groups: RegExpExecArray["groups"]): string {
  if (groups?.single != null) return "'";
  if (groups?.double != null) return '"';
  return "`";
}

/**
 * Extracts the comma-separated specifier text inside braces from an import-like
 * declaration string.
 * @example
 * extractSpecifiersInsideBraces('import { A, type B } from "mod";')
 * // Returns "A, type B"
 */
function extractSpecifiersInsideBraces(matchText: string): string | null {
  // Match ` from ` followed by a quote to avoid matching "from" inside
  // identifiers (e.g., `transformFrom`)
  const fromIndex = matchText.search(/\sfrom\s+['"`]/);
  if (fromIndex < 0) return null;
  const beforeFrom = matchText.slice(0, fromIndex);
  const braceStart = beforeFrom.indexOf("{");
  const braceEnd = beforeFrom.lastIndexOf("}");
  if (braceStart < 0 || braceEnd < 0) return null;
  return beforeFrom.slice(braceStart + 1, braceEnd);
}

// ============================================================================
// Public API: Import Path Operations
// ============================================================================

/**
 * Returns the set of module specifiers found in the given `content` across
 * imports, dynamic imports, and re-exports. Inline `type` specifiers within
 * named imports/exports are also considered for their corresponding type kind.
 * @param content - The source code to analyze
 * @param filter - Optional filter to include only specific paths/types
 */
export function getImportPaths(
  content: string,
  filter?: (path: string, type: ImportPathType) => boolean,
): Set<string> {
  const paths = new Set<string>();

  const addPathsFromPattern = (pattern: RegExp, type: ImportPathType) => {
    for (const match of content.matchAll(pattern)) {
      const path = getPathFromGroups(match.groups);
      if (!path) continue;
      if (filter && !filter(path, type)) continue;
      paths.add(path);
    }
  };

  // Process all standard patterns
  for (const [pattern, type] of PATTERNS) {
    addPathsFromPattern(pattern, type);
  }

  // Handle inline type specifiers mixed with value imports/exports:
  // - import { A, type B } from "..." → also count as import-type
  // - export { A, type T } from "..." → also count as export-type
  const addInlineTypeSpecifiers = (pattern: RegExp, type: ImportPathType) => {
    for (const match of content.matchAll(pattern)) {
      const path = getPathFromGroups(match.groups);
      if (!path) continue;

      const inside = extractSpecifiersInsideBraces(match[0]);
      if (inside == null) continue;
      if (!/\btype\b/.test(inside)) continue;

      if (filter && !filter(path, type)) continue;
      paths.add(path);
    }
  };

  addInlineTypeSpecifiers(IMPORT_NAMED, "import-type");
  addInlineTypeSpecifiers(EXPORT_FROM_NAMED, "export-type");

  return paths;
}

/**
 * Replaces module specifiers in any import/export form using the provided
 * `replacer(path, type)` function. Only the quoted path segment is changed so
 * surrounding code remains untouched.
 * @param content - The source code to transform
 * @param replacer - Function that returns the new path for each module
 */
export function replaceImportPaths(
  content: string,
  replacer: (path: string, type: ImportPathType) => string,
): string {
  let result = content;

  const replacePathsForPattern = (pattern: RegExp, type: ImportPathType) => {
    result = result.replace(pattern, (match, ...args) => {
      const groups = args[args.length - 1] as RegExpExecArray["groups"];
      const path = getPathFromGroups(groups);
      if (!path) return match;

      const newPath = replacer(path, type);
      if (newPath === path) return match;

      // Replace only the quoted path segment to preserve surrounding code
      const quote = getQuoteFromGroups(groups);
      const original = `${quote}${path}${quote}`;
      const replacement = `${quote}${newPath}${quote}`;
      const index = match.indexOf(original);
      if (index < 0) return match;

      return (
        match.slice(0, index) +
        replacement +
        match.slice(index + original.length)
      );
    });
  };

  for (const [pattern, type] of PATTERNS) {
    replacePathsForPattern(pattern, type);
  }

  return result;
}

// Cache for package information to avoid repeated lookups
const packageCache = new Map<
  string,
  NonNullable<ReturnType<typeof readPackageUpSync>> | null
>();

// TypeScript compiler host for resolving modules
const host = ts.createCompilerHost({});

// Cache processed source files (original content + local deps) keyed by abs id
interface CachedFileData {
  file: SourceFile;
  localDeps: string[];
  /** The local files that the import specifiers of the file resolve to. */
  imports: Record<string, string>;
  /** An import of a private part that this checkout does not have. */
  missingPlus?: string;
}

// The files that one example collects.
interface SourceCollection {
  source: CollectedSource;
  graph: Map<string, CachedFileData>;
}

// The cache holds promises, so that examples that load at the same time never
// read a file whose imports are still being collected.
const fileProcessCache = new Map<string, Promise<CachedFileData>>();

// Cache generated flattened file contents keyed by abs id + content hash. The
// files record key depends on baseDir, so recompute it on each call.
const flattenedFileCache = new Map<string, SourceFile>();

// Cache the shown files that merge files of the inlined package, keyed by the
// shown name + the ids and content hash of the merged files.
const inlinedFileCache = new Map<string, SourceFile>();

/** What the source collection needs from Vite. */
interface SourceContext {
  addWatchFile: (id: string) => void;
  resolve: (id: string, importer: string) => Promise<{ id: string } | null>;
}

/** Resolves imports like Node.js, for a script that runs without Vite. */
const nodeContext: SourceContext = {
  addWatchFile() {},
  async resolve(id, importer) {
    const path = resolveExternalImportPath(id, importer);
    // The code that an example shows in a string can look like an import.
    if (!fs.existsSync(path)) return null;
    return { id: path };
  },
};

/**
 * Compute a stable hash for a given string content.
 */
function hashContent(content: string) {
  return createHash("sha256").update(content).digest("hex");
}

function cacheKeyForFile(id: string, content: string) {
  return `${id}?h=${hashContent(content)}`;
}

function getPackage(source: string) {
  const packageDir = dirname(source);
  if (packageCache.has(packageDir)) {
    return packageCache.get(packageDir) ?? null;
  }
  const result = readPackageUpSync({ cwd: packageDir }) ?? null;
  packageCache.set(packageDir, result);
  return result;
}

/**
 * Get the package version from the package.json
 */
function getPackageVersion(source: string) {
  const result = getPackage(source);
  if (!result) return "latest";
  const { version } = result.packageJson;
  if (!version) {
    console.log("No version found for", source);
  }
  return version || "latest";
}

/**
 * Get the package name from the package.json
 */
function getPackageName(source: string) {
  const result = getPackage(source);
  if (!result) return null;
  return result.packageJson.name;
}

/**
 * Whether a path references a local library file.
 */
function isLibPath(path: string) {
  return path.startsWith("#");
}

/**
 * Normalize a filename to a basename without framework suffix and relative
 * path.
 */
function normalizeFilename(filename: string, baseDir: string) {
  const noFrameworkSuffix = removeFrameworkSuffix(filename);
  if (isLibPath(noFrameworkSuffix)) {
    return basename(noFrameworkSuffix);
  }
  return relative(baseDir, noFrameworkSuffix).replace(/^(\.\.?\/)+/, "");
}

/**
 * Remove framework-specific suffixes and replace ../ with ./
 */
function normalizeImportPath(importPath: string) {
  const noFrameworkSuffix = removeFrameworkSuffix(importPath);
  // Treat # aliases as local and collapse path to just the filename
  if (isLibPath(noFrameworkSuffix)) {
    return `./${basename(noFrameworkSuffix)}`;
  }
  // Any relative path outside the current directory should be reduced to just
  // the basename to match flattened output.
  if (/^\.\.\//.test(noFrameworkSuffix)) {
    return `./${basename(noFrameworkSuffix)}`;
  }
  return noFrameworkSuffix;
}

/**
 * Returns the import specifier that points from one shown file to another.
 */
function getShownImportPath(importerFilename: string, targetFilename: string) {
  const path = relative(dirname(importerFilename), targetFilename);
  return path.startsWith("../") ? path : `./${path}`;
}

function isCodeFile(filename: string) {
  return /\.[jt]sx?$/.test(filename);
}

// The options of the oxfmt.config.ts file at the root of the repository, which
// formats the source files. No config file is resolved on purpose: a lookup
// could pick one up from outside the checkout and make the source we publish
// depend on the machine building it.
export const FORMAT_OPTIONS = {
  printWidth: 80,
  jsdoc: false,
  sortImports: { newlinesBetween: false },
} satisfies FormatConfig;

/**
 * Format code like the source files, so that imports that now point to shown
 * files are sorted after the package imports. Class names stay in the order the
 * example wrote them.
 */
async function formatCode(code: string, filename: string) {
  if (!isCodeFile(filename)) return code;
  try {
    const result = await format(filename, code, FORMAT_OPTIONS);
    // Fail silently: a formatting error should not take down the page build,
    // and unformatted source still renders correctly.
    if (result.errors.length) return code;
    return result.code;
  } catch {
    return code;
  }
}

/**
 * Resolve an external import path
 */
function resolveExternalImportPath(id: string, importer: string) {
  const importerUrl = pathToFileURL(importer).href;
  const resolved = resolveImportMeta(id, importerUrl);
  if (resolved.startsWith("file:")) {
    return fileURLToPath(resolved);
  }
  return resolved;
}

function hasRuntimePackage(id: string, importer: string) {
  try {
    resolveExternalImportPath(id, importer);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolve an import to a full path
 */
async function resolveImport(
  context: SourceContext,
  id: string,
  importer: string,
) {
  const { resolvedModule } = ts.resolveModuleName(id, importer, {}, host);
  const external =
    resolvedModule?.isExternalLibraryImport ??
    (!id.startsWith(".") && !isLibPath(id));
  if (external) {
    // A type-only import, such as `hast` in a file of the inlined package, can
    // name a package that only an @types package provides.
    const typesPackage = resolvedModule?.packageId?.name.startsWith("@types/");
    if (typesPackage && !hasRuntimePackage(id, importer)) {
      return { id, external: true, resolvedPath: null, resolvedModule };
    }
    return {
      id,
      external: true,
      resolvedPath: resolveExternalImportPath(id, importer),
      resolvedModule,
    };
  }
  const resolved = await context.resolve(id, importer);
  if (!resolved) return null;
  // The module of a plugin, such as the replacement of a missing private part,
  // has no file.
  if (resolved.id.startsWith("\0")) return null;
  return {
    id: resolved.id,
    external: false,
    resolvedPath: resolved.id,
    resolvedModule,
  };
}

/**
 * Add a dependency to the source object
 */
function collectDependencyFromResolved(
  file: SourceFile,
  resolved: NonNullable<Awaited<ReturnType<typeof resolveImport>>>,
) {
  const packageName =
    resolved.resolvedPath && getPackageName(resolved.resolvedPath);
  if (resolved.resolvedPath && resolved.external && packageName) {
    file.dependencies ??= {};
    if (!file.dependencies[packageName]) {
      file.dependencies[packageName] = getPackageVersion(resolved.resolvedPath);
    }
  }
  const typesPackageId = resolved.resolvedModule?.packageId?.name;
  const hasTypes = typesPackageId && typesPackageId.startsWith("@types/");
  const resolvedTypesPath = resolved.resolvedModule?.resolvedFileName;
  if (hasTypes && resolvedTypesPath) {
    file.devDependencies ??= {};
    if (!file.devDependencies[typesPackageId]) {
      file.devDependencies[typesPackageId] =
        getPackageVersion(resolvedTypesPath);
    }
  }
}

async function addFrameworkDependenciesToFile(
  context: SourceContext,
  filePath: string,
  file: SourceFile,
) {
  const filename = basename(filePath);
  const frameworkName = getFrameworkByFilename(filename);
  if (!frameworkName) return;
  const framework = getFramework(frameworkName);
  for (const dependency of framework.dependencies) {
    const resolved = await resolveImport(context, dependency, filePath);
    if (!resolved) continue;
    collectDependencyFromResolved(file, resolved);
  }
}

/**
 * Load a source file and collect local dependency ids. Uses a cache keyed by
 * absolute file id. The returned `file` is unmodified and suitable for
 * placement under `source.sources`.
 */
async function loadSourceFileCached(
  context: SourceContext,
  id: string,
): Promise<CachedFileData> {
  const content = await fs.promises.readFile(id, "utf-8");
  const cacheKey = cacheKeyForFile(id, content);
  const cached = fileProcessCache.get(cacheKey);
  if (cached) return cached;
  const data = loadSourceFile(context, id, content);
  fileProcessCache.set(cacheKey, data);
  // A failed load can work later, such as after a missing file comes back.
  data.catch(() => fileProcessCache.delete(cacheKey));
  return data;
}

async function loadSourceFile(
  context: SourceContext,
  id: string,
  content: string,
) {
  const fileRef: SourceFile = { id, content };
  const data: CachedFileData = { file: fileRef, localDeps: [], imports: {} };
  // The comments of the CSS files of the inlined package list @import lines,
  // which aren't imports. The plugin orders these files on its own.
  if (isInlinedFile(id) && id.endsWith(".css")) return data;
  await addFrameworkDependenciesToFile(context, id, fileRef);
  const imports = getImportPaths(content);
  for (const importPath of imports) {
    const resolved = await resolveImport(context, importPath, id);
    if (!resolved) {
      if (importPath.startsWith(`#app/${PLUS_DIR}/`)) {
        data.missingPlus = importPath;
      }
      continue;
    }
    const { resolvedPath } = resolved;
    // The files of the inlined package show as local files.
    const inlined = !!resolvedPath && isInlinedFile(resolvedPath);
    if (resolved.external && !inlined) {
      collectDependencyFromResolved(fileRef, resolved);
      continue;
    }
    const depId = inlined ? resolvedPath : resolved.id;
    data.localDeps.push(depId);
    data.imports[importPath] = depId;
  }
  return data;
}

interface ProcessFileParams {
  context: SourceContext;
  collection: SourceCollection;
  id: string;
  processedModules?: Set<string>;
}

/**
 * Process a single file and extract its dependencies
 */
async function processFile({
  context,
  collection,
  id,
  processedModules = new Set<string>(),
}: ProcessFileParams) {
  // Skip if already processed to avoid circular dependencies
  if (processedModules.has(id)) return;
  processedModules.add(id);
  context.addWatchFile(id);
  const data = await loadSourceFileCached(context, id);
  collection.source.sources[id] = data.file;
  collection.graph.set(id, data);
  for (const depId of data.localDeps) {
    if (!processedModules.has(depId)) {
      await processFile({ context, collection, id: depId, processedModules });
    }
  }
}

/**
 * Adds the companion files of the collected files of the inlined package, and
 * the files that they import, until no new file comes in.
 */
async function addInlinedCompanionFiles(
  context: SourceContext,
  collection: SourceCollection,
  options: InlineOptions,
) {
  let added = true;
  while (added) {
    added = false;
    for (const id of Object.keys(collection.source.sources)) {
      if (!isInlinedFile(id)) continue;
      for (const companion of getInlinedCompanionFiles(id, options)) {
        if (collection.source.sources[companion]) continue;
        await processFile({ context, collection, id: companion });
        added = true;
      }
    }
  }
}

/**
 * Returns the CSS files of the collected style recipe files of the inlined
 * package. A file comes after the files of the style recipes that its style
 * recipe imports, because it can use their custom variants.
 */
function getInlinedCssFiles(collection: SourceCollection) {
  const ids = Object.keys(collection.source.sources).filter(isInlinedFile);
  const styleId = ids.find(isInlinedStyleFile);
  if (!styleId) return [];
  const cssFiles = new Set([getInlinedBaseCssFile(styleId)]);
  const visited = new Set<string>();
  const visit = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    for (const depId of collection.graph.get(id)?.localDeps ?? []) {
      if (!isInlinedFile(depId)) continue;
      visit(depId);
    }
    const cssFile = id.endsWith(".css") ? id : getInlinedCssFile(id);
    if (!cssFile) return;
    cssFiles.add(cssFile);
  };
  for (const id of ids.sort()) {
    visit(id);
  }
  return [...cssFiles];
}

interface BuildFilesParams {
  context: SourceContext;
  collection: SourceCollection;
  baseDir: string;
  options: InlineOptions;
}

/**
 * Build the files of an example: the example files, then the files of the
 * inlined package, then the CSS files. Throws when two files get the same name.
 */
async function buildFiles({
  context,
  collection,
  baseDir,
  options,
}: BuildFilesParams) {
  const files: Record<string, SourceFile> = {};
  const addFile = (key: string, file: SourceFile) => {
    const previous = files[key];
    if (previous) {
      throw new Error(
        `Duplicate filename after flattening: ${key} (from ${previous.id} and ${file.id})`,
      );
    }
    files[key] = file;
  };
  const inlinedIds: string[] = [];
  for (const file of Object.values(collection.source.sources)) {
    if (isInlinedFile(file.id)) {
      inlinedIds.push(file.id);
      continue;
    }
    const { key, file: generated } = await generateFlattenedFileCached({
      baseDir,
      file,
      imports: collection.graph.get(file.id)?.imports ?? {},
      options,
    });
    addFile(key, generated);
  }
  const codeIds = inlinedIds.filter((id) => !id.endsWith(".css"));
  const codeFiles = await buildInlinedCodeFiles(collection, codeIds, options);
  for (const [key, file] of codeFiles) {
    addFile(key, file);
  }
  const cssFiles = await buildInlinedCssFiles({
    context,
    collection,
    options,
  });
  for (const [key, file] of cssFiles) {
    addFile(key, file);
  }
  return files;
}

/**
 * Build the shown code files of the inlined package, which can each merge
 * several of its source files, in name order.
 */
async function buildInlinedCodeFiles(
  collection: SourceCollection,
  ids: string[],
  options: InlineOptions,
) {
  const getFileName = (id: string) => getInlinedFileName(id, options);
  const groups = new Map<string, InlinedPart[]>();
  for (const id of ids) {
    const data = collection.graph.get(id);
    if (!data) continue;
    const fileName = getFileName(id);
    const parts = groups.get(fileName) ?? [];
    const companions = getInlinedCompanionFiles(id, options);
    const previous = parts.find((part) => !companions.includes(part.id));
    if (previous) {
      throw new Error(
        `Duplicate filename: ${fileName} (from ${previous.id} and ${id})`,
      );
    }
    parts.push({ id, content: data.file.content, imports: data.imports });
    groups.set(fileName, parts);
  }
  assertNoInlinedImportCycle(groups, getFileName);
  const fileNames = [...groups.keys()].sort();
  return Promise.all(
    fileNames.map(async (fileName) => {
      const parts = groups.get(fileName) ?? [];
      const file = await generateInlinedFileCached({
        collection,
        fileName,
        parts,
        getFileName,
        options,
      });
      return [fileName, file] as const;
    }),
  );
}

// Merged files that import each other in a loop can throw while they load, so
// the build fails until the shared code moves to another file. A loop of type
// imports also fails, so that people can copy the shown files one at a time.
function assertNoInlinedImportCycle(
  groups: Map<string, InlinedPart[]>,
  getFileName: (id: string) => string,
) {
  const edges = new Map<string, Set<string>>();
  for (const [fileName, parts] of groups) {
    const targets = new Set<string>();
    for (const part of parts) {
      for (const target of Object.values(part.imports)) {
        if (!isInlinedFile(target)) continue;
        const targetName = getFileName(target);
        if (targetName === fileName) continue;
        targets.add(targetName);
      }
    }
    edges.set(fileName, targets);
  }
  const cycle = findImportCycle(edges);
  if (!cycle) return;
  throw new Error(
    `The shown files import each other in a loop: ${cycle.join(" → ")}. A file in a loop that reads an import while it loads can throw, and people can't copy the files one at a time. Move the shared code to another file.`,
  );
}

interface GenerateInlinedFileParams {
  collection: SourceCollection;
  fileName: string;
  parts: InlinedPart[];
  getFileName: (id: string) => string;
  options: InlineOptions;
}

/**
 * Generate a shown file that merges files of the inlined package. Uses a cache
 * keyed by the shown name and the merged files.
 */
async function generateInlinedFileCached({
  collection,
  fileName,
  parts,
  getFileName,
  options,
}: GenerateInlinedFileParams) {
  // The shown names of the imports are in the key, since a name changes when a
  // style recipe file gets a style component file.
  const partsKey = parts.map((part) => {
    const shownImports = getShownInlinedImports(part.imports, options);
    return `${part.id}\n${part.content}\n${shownImports}`;
  });
  const cacheKey = cacheKeyForFile(fileName, partsKey.sort().join("\0"));
  const cached = inlinedFileCache.get(cacheKey);
  if (cached) return cached;
  const code = mergeInlinedFiles({ fileName, parts, getFileName });
  const partFiles: Record<string, SourceFile> = {};
  for (const part of parts) {
    const data = collection.graph.get(part.id);
    if (!data) continue;
    partFiles[part.id] = data.file;
  }
  const { deps, devDeps } = computeTopLevelDependencies(partFiles);
  const [mainPart] = parts.filter((part) => part.id.endsWith(".tsx"));
  const generated: SourceFile = {
    id: (mainPart ?? parts[0])?.id ?? fileName,
    content: await formatCode(code, fileName),
    dependencies: deps,
    devDependencies: devDeps,
  };
  inlinedFileCache.set(cacheKey, generated);
  return generated;
}

/**
 * Returns the shown names of the files of the inlined package that a file
 * imports, as text for a cache key.
 */
function getShownInlinedImports(
  imports: Record<string, string>,
  options: InlineOptions,
) {
  return Object.entries(imports)
    .filter(([, target]) => isInlinedFile(target))
    .map(([path, target]) => `${path}=${getInlinedFilePath(target, options)}`)
    .join("\n");
}

interface BuildInlinedCssFilesParams {
  context: SourceContext;
  collection: SourceCollection;
  options: InlineOptions;
}

/**
 * Build the CSS files of the inlined package, in the order that their styles
 * need.
 */
async function buildInlinedCssFiles({
  context,
  collection,
  options,
}: BuildInlinedCssFilesParams) {
  const cssIds = getInlinedCssFiles(collection);
  if (!cssIds.length) return [];
  const files: Array<readonly [string, SourceFile]> = [];
  for (const id of cssIds) {
    await processFile({ context, collection, id });
    const original = collection.source.sources[id];
    if (!original) continue;
    const file: SourceFile = {
      id,
      content: getInlinedCssContent(id, original.content, options),
    };
    if (id === getInlinedBaseCssFile(id)) {
      const tailwind = "@ariakit/tailwind";
      await addDependency({ context, file, id: tailwind, entry: id });
    }
    files.push([getInlinedFileName(id, options), file]);
  }
  return files;
}

interface AddDependencyParams {
  context: SourceContext;
  file: SourceFile;
  id: string;
  entry: string;
}

// Adds a package that a CSS file imports to the dependencies of the file.
async function addDependency({
  context,
  file,
  id,
  entry,
}: AddDependencyParams) {
  const resolved = await resolveImport(context, id, entry);
  if (!resolved) return;
  collectDependencyFromResolved(file, resolved);
}

/**
 * Compute top-level dependency maps by unioning per-file maps.
 */
function computeTopLevelDependencies(files: Record<string, SourceFile>) {
  const deps: Record<string, string> = {};
  const devDeps: Record<string, string> = {};
  for (const f of Object.values(files)) {
    for (const [name, version] of Object.entries(f.dependencies ?? {})) {
      if (deps[name] == null) deps[name] = version;
    }
    for (const [name, version] of Object.entries(f.devDependencies ?? {})) {
      if (devDeps[name] == null) devDeps[name] = version;
    }
  }
  return { deps, devDeps };
}

interface GenerateFlattenedFileParams {
  baseDir: string;
  file: SourceFile;
  /** The local files that the import specifiers of the file resolve to. */
  imports: Record<string, string>;
  options: InlineOptions;
}

/**
 * Generate a flattened file (final files record entry) from a source file. Uses
 * a cache keyed by absolute id.
 */
async function generateFlattenedFileCached({
  baseDir,
  file,
  imports,
  options,
}: GenerateFlattenedFileParams) {
  const filename = normalizeFilename(file.id, baseDir);
  // Each import points to where the example shows the imported file.
  const getImportPath = (path: string) => {
    const target = imports[path];
    // A package, or a file that this checkout does not have.
    if (!target) return normalizeImportPath(path);
    const shownTarget = isInlinedFile(target)
      ? getInlinedFilePath(target, options)
      : normalizeFilename(target, baseDir);
    return getShownImportPath(filename, shownTarget);
  };
  // The new import paths are in the key, because they depend on the example,
  // and on the names that the files of the inlined package get.
  const shownImports = Object.keys(imports).map(getImportPath).join("\n");
  const cacheKey = cacheKeyForFile(file.id, `${file.content}\0${shownImports}`);
  const cached = flattenedFileCache.get(cacheKey);
  if (cached) return { key: filename, file: cached };
  let content = replaceImportPaths(file.content, getImportPath);
  if (content !== file.content && isCodeFile(filename)) {
    content = mergeDuplicateImports(filename, content);
    content = await formatCode(content, basename(filename));
  }
  const generated: SourceFile = {
    id: file.id,
    content,
    dependencies: file.dependencies,
    devDependencies: file.devDependencies,
  };
  flattenedFileCache.set(cacheKey, generated);
  return { key: filename, file: generated };
}

export interface CollectSourceParams {
  /** The absolute path of the entry file, such as `index.react.tsx`. */
  entry: string;
  /**
   * Whether the files of the example import the components from the folder that
   * the site shows, such as `./ui/button.tsx`.
   */
  folders?: boolean;
}

/**
 * Stops when a free file leads to one that needs Ariakit Plus. The site itself
 * and a sandbox can import a private part, so a path through them counts too.
 * Everybody can read all files of any other entry that is not private.
 */
function assertNoPlusImport({ graph }: SourceCollection, entry: string) {
  const canImport = isPlusFile(entry) || isSandboxFile(entry);
  const isFree = canImport ? isFreeFile : (id: string) => !isPlusFile(id);
  for (const start of [...graph.keys()].filter(isFree)) {
    const visited = new Set([start]);
    // The set grows while the loop reads it.
    for (const id of visited) {
      const imports = graph.get(id)?.localDeps ?? [];
      const plusId = imports.find(isPlusFile) ?? graph.get(id)?.missingPlus;
      if (plusId) {
        const through = id === start ? "" : ` through ${id}`;
        throw new Error(
          `${start} is free, but it imports ${plusId}${through}, which needs Ariakit Plus`,
        );
      }
      for (const depId of imports) {
        // Another free file has a turn of its own, so the error names the one
        // with the mistake.
        if (isFreeFile(depId)) continue;
        visited.add(depId);
      }
    }
  }
}

/** Reads the entry file of an example, and all local files that it leads to. */
async function collectGraph(context: SourceContext, entry: string) {
  const source: CollectedSource = {
    sources: {},
    dependencies: {},
    devDependencies: {},
    files: {},
  };
  const collection: SourceCollection = { source, graph: new Map() };

  // Process the entry file first
  await processFile({ context, collection, id: entry });

  // If this is a Next.js convention file, auto-include siblings and nested
  // routes
  if (isNextjsConventionFile(basename(entry))) {
    const siblingFiles = await findSiblingConventionFiles(entry);
    const nestedFiles = await findNestedRouteFiles(dirname(entry));
    for (const id of [...siblingFiles, ...nestedFiles]) {
      await processFile({ context, collection, id });
    }
  }
  return collection;
}

/**
 * Collects the files and packages of an example for a version of the CLI. A
 * plain Node.js script can call it.
 */
export async function collectSource({ entry, folders }: CollectSourceParams) {
  const context = nodeContext;
  const collection = await collectGraph(context, entry);
  const { source } = collection;
  const options = { ...getInlineOptions(entry), folders };
  await addInlinedCompanionFiles(context, collection, options);

  // Build files by normalizing paths
  source.files = await buildFiles({
    context,
    collection,
    baseDir: dirname(entry),
    options,
  });
  assertNoPlusImport(collection, entry);
  source.sources = Object.fromEntries(
    Object.entries(source.sources).filter(([id]) => !isInlinedFile(id)),
  );
  // Compute top-level dependencies/devDependencies from files
  const { deps, devDeps } = computeTopLevelDependencies(source.files);
  source.dependencies = deps;
  source.devDependencies = devDeps;
  return source;
}

function getInlineOptions(entry: string): InlineOptions {
  // Only React has style components. A Next.js page is a React entry.
  const framework = getFrameworkByFilename(basename(entry)) ?? "react";
  return { styleComponents: framework === "react" };
}

/** Collects only the entry file of an example, for the panel of its card. */
async function collectEntryFile(context: SourceContext, id: string) {
  // The page of a Next.js example renders in its layout, which shows more.
  const entry = getNextjsEntryFile(dirname(id)) ?? id;
  context.addWatchFile(entry);
  const { file, imports } = await loadSourceFileCached(context, entry);
  const { key, file: shown } = await generateFlattenedFileCached({
    baseDir: dirname(entry),
    file,
    imports,
    options: { ...getInlineOptions(entry), folders: true },
  });
  return { fileName: key, code: shown.content };
}

/** Returns the code of an example as the page of its component shows it. */
async function collectComponentCode(context: SourceContext, id: string) {
  const { file, imports } = await loadSourceFileCached(context, id);
  const { content } = file;
  const code = getComponentCode({ file: id, content, imports });
  const formatted = await format(basename(id), code, FORMAT_OPTIONS);
  // `getComponentCode` edits the text of the example, so an error can only mean
  // that it made wrong code.
  if (formatted.errors.length) {
    const [error] = formatted.errors;
    throw new Error(`The simple code of ${id} is not valid: ${error?.message}`);
  }
  // The elements are a statement for the formatter, which ends it.
  return getPreviewCode(formatted.code).replace(/;$/, "");
}

/**
 * Custom plugin that gives the code of an example to the panel of its card. The
 * source name of an entry in one of the preview `roots` is its preview id.
 */
export function sourcePlugin(roots: ResolvedPreviewRoot[] = []) {
  const queryString = "?source";

  const getSourceName = (dir: string) => {
    const previewId = getPreviewIdFromDir(roots, dir);
    if (previewId) return previewId;
    return dir.replace(/^.+\/nextjs\/app\//, "");
  };

  const plugin: Plugin & {
    configureVitest?: (context: VitestPluginContext) => void;
  } = {
    name: "vite-plugin-source",

    // Vitest keeps modules between runs, keyed by the id and the content of the
    // file. The code of a `?source` module also depends on the files that its
    // entry imports, so it must load in each run.
    configureVitest({ defineCacheKeyGenerator }) {
      defineCacheKeyGenerator(({ id }) => {
        if (id.endsWith(queryString)) return false;
        return;
      });
    },

    async load(id) {
      if (!id.endsWith(queryString)) return;
      const entry = id.replace(queryString, "");
      const { fileName, code } = await collectEntryFile(this, entry);
      // The other files are not in the module, but people copy them too.
      assertNoPlusImport(await collectGraph(this, entry), entry);
      const name = getSourceName(dirname(entry));
      // Its folder or its mark decides if the module can have the code.
      this.addWatchFile(join(dirname(entry), "preview.json"));
      const isPlus = isPlusFile(entry) || (await isPlusPreview(roots, name));
      const source: Source = isPlus
        ? { name, fileName, code: "", plusLines: getPreviewCodeLines(code) }
        : { name, fileName, code };
      const root = roots.find(({ dir }) => isInDirectory(entry, dir));
      if (!isPlus && root?.kind === COMPONENTS_PREVIEW_KIND) {
        source.componentCode = await collectComponentCode(this, entry);
      }
      return `export default ${JSON.stringify(source)};`;
    },
  };
  return plugin;
}
