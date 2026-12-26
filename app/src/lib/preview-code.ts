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

/** The code of a preview, which the panel of its card loads as it opens. */
export interface PreviewCode {
  /**
   * The URL of the highlighted lines of the code. It is a partial page, or a
   * route that asks for Ariakit Plus first.
   */
  url: string;
  /** The number of lines, so the placeholder can take the final height. */
  lines: number;
}

export interface GetPreviewCodeUrlParams {
  framework: Framework;
  /** The name of the source, which is the preview id for most previews. */
  sourceName: string;
  /** The name of the entry file as it shows, such as `index.tsx`. */
  fileName: string;
  /** Whether the code needs Ariakit Plus. */
  plus?: boolean;
}

/**
 * Returns the URL of the partial page with the highlighted lines of the entry
 * file of a source. Code that needs Ariakit Plus has no page, but a route that
 * checks who asks.
 */
export function getPreviewCodeUrl({
  framework,
  sourceName,
  fileName,
  plus,
}: GetPreviewCodeUrlParams) {
  if (plus) {
    return `${PLUS_CODE_PATH}?${new URLSearchParams({ name: sourceName })}`;
  }
  return `/partials/${framework}/previews/${sourceName}/${fileName}/`;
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
