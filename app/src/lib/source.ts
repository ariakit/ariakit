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
import { basename, dirname, join, relative, resolve } from "node:path";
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
  isNextjsConventionFile,
} from "./nextjs.ts";
import { isInDirectory } from "./path.ts";
import {
  isFreeFile,
  isPlusFile,
  isSandboxFile,
  PLUS_DIR,
} from "./plus-folder.ts";
import { getPreviewCodeLines } from "./preview-code.ts";
import { getPreviewIdFromDir, isPlusPreview } from "./preview-discovery.ts";
import type { ResolvedPreviewRoot } from "./preview-discovery.ts";
import {
  CSS_ENTRY_FILE_NAME,
  findImportCycle,
  getCssEntryContent,
  getInlinedCompanionFiles,
  getInlinedBaseCssFile,
  getInlinedCssContent,
  getInlinedCssFile,
  getInlinedFileName,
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
  /**
   * The id of a shown file that many sources can show with the same content,
   * such as a file of the inlined package. These sources load the file from one
   * shared module, and the code panel from one shared page.
   */
  sharedId?: string;
  /**
   * The number of lines of a file whose code needs Ariakit Plus. Such a file
   * has no `content`, so no part of the site can have its code by accident. The
   * code panel asks the server for it.
   */
  plusLines?: number;
}

export interface Source {
  /** The name of the source. */
  name: string;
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

export type CollectedSource = Omit<Source, "name">;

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

// The files that one `?source` module collects.
interface SourceCollection {
  source: CollectedSource;
  graph: Map<string, CachedFileData>;
}

// The cache holds promises, so that `?source` modules that load at the same
// time never read a file whose imports are still being collected.
const fileProcessCache = new Map<string, Promise<CachedFileData>>();

// Cache generated flattened file contents keyed by abs id + content hash. The
// files record key depends on baseDir, so recompute it on each call.
const flattenedFileCache = new Map<string, SourceFile>();

// Cache the shown files that merge files of the inlined package, keyed by the
// shown name + the ids and content hash of the merged files.
const inlinedFileCache = new Map<string, SourceFile>();

// Every source that uses a file of the inlined package would hold its own copy
// of the file, which takes too much memory across all previews. The `?source`
// modules import these files from shared virtual modules instead.
const SHARED_FILE_PREFIX = "virtual:ariakit-source-file/";
const RESOLVED_SHARED_FILE_PREFIX = `\0${SHARED_FILE_PREFIX}`;
const sharedFiles = new Map<string, SourceFile>();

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

interface NormalizeNestedImportPathParams {
  importPath: string;
  importer: string;
  baseDir: string;
}

/**
 * Points an import in a file nested under the base directory, such as a Next.js
 * route in a subfolder, to where the flattened output shows the imported file:
 * at its own path under the base directory, or at the top level when it comes
 * from an alias or from outside the base directory.
 */
function normalizeNestedImportPath({
  importPath,
  importer,
  baseDir,
}: NormalizeNestedImportPathParams) {
  const noFrameworkSuffix = removeFrameworkSuffix(importPath);
  const isLib = isLibPath(noFrameworkSuffix);
  // Package imports stay as they are.
  if (!isLib && !noFrameworkSuffix.startsWith(".")) return noFrameworkSuffix;
  const target = resolve(dirname(importer), noFrameworkSuffix);
  const shownTarget =
    !isLib && isInDirectory(target, baseDir)
      ? relative(baseDir, target)
      : basename(noFrameworkSuffix);
  return getShownImportPath(normalizeFilename(importer, baseDir), shownTarget);
}

/**
 * Returns the import specifier that points from one shown file to another.
 */
function getShownImportPath(importerFilename: string, targetFilename: string) {
  const path = relative(dirname(importerFilename), targetFilename);
  return path.startsWith(".") ? path : `./${path}`;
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
    // The code panel shows the files of the inlined package as local files.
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
  entry: string;
  options: InlineOptions;
}

/**
 * Build the files that the code panel shows: the example files, then the files
 * of the inlined package, then the CSS files. Throws when two files get the
 * same name.
 */
async function buildFiles({
  context,
  collection,
  baseDir,
  entry,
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
    entry,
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
    if (options.separateFiles && previous) {
      throw new Error(
        `Duplicate filename: ${fileName} (from ${previous.id} and ${id})`,
      );
    }
    // A shown file is either free or private, so it cannot have code of both
    // kinds.
    const other = parts.find((part) => isPlusFile(part.id) !== isPlusFile(id));
    if (other) {
      throw new Error(
        `Only one of ${other.id} and ${id} needs Ariakit Plus, but both show as ${fileName}`,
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
  const generated = shareFile(fileName, {
    id: (mainPart ?? parts[0])?.id ?? fileName,
    content: await formatCode(code, fileName),
    dependencies: deps,
    devDependencies: devDeps,
  });
  inlinedFileCache.set(cacheKey, generated);
  return generated;
}

/**
 * Gives a shown file of the inlined package an id from its name and content, so
 * that all the sources that show it share one module and one page.
 */
function shareFile(fileName: string, file: SourceFile) {
  const sharedId = hashContent(`${fileName}\0${JSON.stringify(file)}`).slice(
    0,
    16,
  );
  const shared: SourceFile = { ...file, sharedId };
  sharedFiles.set(sharedId, shared);
  return shared;
}

/**
 * Returns the code of a `?source` module. The shown files of the inlined
 * package come from shared modules.
 */
function getSourceModuleCode(source: Source) {
  const { files, ...rest } = source;
  const imports: string[] = [];
  const entries = Object.entries(files).map(([name, file]) => {
    const key = JSON.stringify(name);
    if (!file.sharedId) return `${key}:${JSON.stringify(file)}`;
    const binding = `file${imports.length}`;
    const specifier = JSON.stringify(`${SHARED_FILE_PREFIX}${file.sharedId}`);
    imports.push(`import ${binding} from ${specifier};`);
    return `${key}:${binding}`;
  });
  // The JSON of the other fields without its closing brace, then the files.
  const body = `${JSON.stringify(rest).slice(0, -1)},"files":{${entries.join(",")}}}`;
  return `${imports.join("\n")}\nexport default ${body};\n`;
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
    .map(([path, target]) => `${path}=${getInlinedFileName(target, options)}`)
    .join("\n");
}

interface BuildInlinedCssFilesParams {
  context: SourceContext;
  collection: SourceCollection;
  entry: string;
  options: InlineOptions;
}

/**
 * Build the shown CSS files: a generated entry file that imports the others in
 * order, then the CSS files of the inlined package in that order. With
 * `separateFiles`, there is no entry file.
 */
async function buildInlinedCssFiles({
  context,
  collection,
  entry,
  options,
}: BuildInlinedCssFilesParams) {
  const cssIds = getInlinedCssFiles(collection);
  if (!cssIds.length) return [];
  const files: Array<readonly [string, SourceFile]> = [];
  // The CLI makes one entry file for all the examples and components of a
  // project.
  if (!options.separateFiles) {
    const entryFile: SourceFile = {
      id: CSS_ENTRY_FILE_NAME,
      content: getCssEntryContent(
        cssIds.map((id) => getInlinedFileName(id, options)),
      ),
    };
    await addDependency({ context, file: entryFile, id: "tailwindcss", entry });
    files.push([
      CSS_ENTRY_FILE_NAME,
      shareFile(CSS_ENTRY_FILE_NAME, entryFile),
    ]);
  }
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
    const fileName = getInlinedFileName(id, options);
    files.push([fileName, shareFile(fileName, file)]);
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
  // A nested file's imports depend on its place under the base directory.
  const nested = isInDirectory(file.id, baseDir) && dirname(filename) !== ".";
  const cacheId = nested ? `${file.id}?base=${baseDir}` : file.id;
  // The shown names of the imports of the inlined package are in the key, since
  // a name changes when a style recipe file gets a style component file.
  const shownImports = getShownInlinedImports(imports, options);
  const cacheKey = cacheKeyForFile(cacheId, `${file.content}\0${shownImports}`);
  const cached = flattenedFileCache.get(cacheKey);
  if (cached) return { key: filename, file: cached };
  let content = replaceImportPaths(file.content, (path) => {
    const target = imports[path];
    if (target && isInlinedFile(target)) {
      const shownTarget = getInlinedFileName(target, options);
      return getShownImportPath(filename, shownTarget);
    }
    if (!nested) return normalizeImportPath(path);
    return normalizeNestedImportPath({
      importPath: path,
      importer: file.id,
      baseDir,
    });
  });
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
  /** Resolves imports like Node.js by default. */
  context?: SourceContext;
  separateFiles?: InlineOptions["separateFiles"];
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

/**
 * Collects the files and packages of an example. The Vite plugin uses it for
 * the code panel, and a plain Node.js script can call it too.
 */
export async function collectSource({
  entry,
  context = nodeContext,
  separateFiles,
}: CollectSourceParams) {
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
  const entryFilename = basename(entry);
  if (isNextjsConventionFile(entryFilename)) {
    const siblingFiles = await findSiblingConventionFiles(entry);
    const nestedFiles = await findNestedRouteFiles(dirname(entry));
    for (const id of [...siblingFiles, ...nestedFiles]) {
      await processFile({ context, collection, id });
    }
  }

  // Only React has style components. A Next.js page is a React entry.
  const framework = getFrameworkByFilename(entryFilename) ?? "react";
  const options: InlineOptions = {
    styleComponents: framework === "react",
    separateFiles,
  };
  await addInlinedCompanionFiles(context, collection, options);

  // Build files by normalizing paths
  source.files = await buildFiles({
    context,
    collection,
    baseDir: dirname(entry),
    entry,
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

/**
 * Takes the code of an example out of its source, and keeps the names of its
 * files. The shared files of the free `@ariakit/ui` stay, because everybody can
 * have them.
 */
function hidePlusCode(source: Source): Source {
  const files = Object.entries(source.files).map(([name, file]) => {
    if (file.sharedId && !isPlusFile(file.id)) return [name, file] as const;
    const { sharedId, ...rest } = file;
    const plusLines = getPreviewCodeLines(file.content);
    return [name, { ...rest, content: "", plusLines }] as const;
  });
  return { ...source, sources: {}, files: Object.fromEntries(files) };
}

/**
 * Custom plugin to extract source code and dependencies using Vite's module
 * graph. The source name of an entry in one of the preview `roots` is its
 * preview id.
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
    // file. A `?source` module depends on many files and imports shared modules
    // that live only in the memory of the plugin, so it must load in each run.
    configureVitest({ defineCacheKeyGenerator }) {
      defineCacheKeyGenerator(({ id }) => {
        if (id.endsWith(queryString)) return false;
        if (id.includes(SHARED_FILE_PREFIX)) return false;
        return;
      });
    },

    resolveId(id) {
      if (!id.startsWith(SHARED_FILE_PREFIX)) return;
      return `\0${id}`;
    },

    async load(id) {
      if (id.startsWith(RESOLVED_SHARED_FILE_PREFIX)) {
        const sharedId = id.slice(RESOLVED_SHARED_FILE_PREFIX.length);
        const file = sharedFiles.get(sharedId);
        // The `?source` module that imports the file adds it first.
        if (!file) throw new Error(`Unknown shared source file: ${sharedId}`);
        return `export default ${JSON.stringify(file)};`;
      }
      if (!id.endsWith(queryString)) return;
      const entry = id.replace(queryString, "");
      const collected = await collectSource({ entry, context: this });
      const source = { name: getSourceName(dirname(id)), ...collected };
      // Its mark or a private file in it decides if the module can have the
      // code.
      this.addWatchFile(join(dirname(entry), "preview.json"));
      const isPlus =
        Object.values(source.files).some((file) => isPlusFile(file.id)) ||
        (await isPlusPreview(roots, source.name));
      return getSourceModuleCode(isPlus ? hidePlusCode(source) : source);
    },
  };
  return plugin;
}
