/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { HighlightLanguage } from "@ariakit/ui/utils/highlight.server";
import type { FileIconData } from "#app/recipes/code-block/file-icons.ts";
import type { Framework } from "./schemas.ts";

/** The route with the code of the examples that need Ariakit Plus. */
export const PLUS_CODE_PATH = "/api/plus/code";

const languagesByExtension: Record<string, HighlightLanguage> = {
  cjs: "js",
  css: "css",
  cts: "ts",
  diff: "diff",
  html: "html",
  js: "js",
  json: "json",
  jsx: "jsx",
  md: "md",
  mjs: "js",
  mts: "ts",
  sh: "sh",
  ts: "ts",
  tsx: "tsx",
};

/**
 * A source file of a preview that the code dialog of its card loads when its
 * tab shows.
 */
export interface PreviewCodeFile {
  /** The path of the file in the source, such as `index.tsx`. */
  name: string;
  /**
   * The URL of the highlighted lines of the file. It is a partial page, or a
   * route that asks for Ariakit Plus first.
   */
  url: string;
  /** The number of lines, so the placeholder can take the final height. */
  lines: number;
  /** The icon of the file tab, from `getFileIcon` on the server. */
  icon?: FileIconData;
}

export interface GetPreviewCodeFileUrlParams {
  framework: Framework;
  /** The name of the source, which is the preview id for most previews. */
  sourceName: string;
  /** The path of the file in the source, such as `index.tsx`. */
  fileName: string;
  /** The `sharedId` of a file that many sources show, from the source. */
  sharedId?: string;
  /** Whether the code of the file needs Ariakit Plus. */
  plus?: boolean;
}

/**
 * Returns the URL of the partial page with the highlighted lines of a source
 * file. A `files` segment separates the source name from the file path, so the
 * file `b/c.tsx` of the source `a` and the file `c.tsx` of the source `a/b` get
 * different URLs. A file that many sources show, such as `button.tsx` of
 * `@ariakit/ui`, has one page for all of them. A file that needs Ariakit Plus
 * has no page, but a route that checks who asks.
 */
export function getPreviewCodeFileUrl({
  framework,
  sourceName,
  fileName,
  sharedId,
  plus,
}: GetPreviewCodeFileUrlParams) {
  if (plus) {
    const params = new URLSearchParams({ name: sourceName, file: fileName });
    return `${PLUS_CODE_PATH}?${params}`;
  }
  if (sharedId) return `/partials/shared/${sharedId}/${fileName}/`;
  return `/partials/${framework}/previews/${sourceName}/files/${fileName}/`;
}

/**
 * Returns the language that `highlight` uses for a file. A file without a
 * grammar shows as plain text.
 */
export function getPreviewCodeLanguage(fileName: string): HighlightLanguage {
  const extension = fileName.split(".").pop();
  if (!extension) return "text";
  if (!Object.hasOwn(languagesByExtension, extension)) return "text";
  return languagesByExtension[extension] ?? "text";
}

/**
 * Returns the code of a file as it shows, without the final line break, so the
 * code doesn't end with an empty line.
 */
export function getPreviewCode(content: string) {
  return content.replace(/\n+$/, "");
}

/** Returns the number of lines of a file as it shows. */
export function getPreviewCodeLines(content: string) {
  return getPreviewCode(content).split("\n").length;
}
