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
import { basename, dirname, join } from "node:path";

// Cloudflare Workers domain for Next.js app
const NEXTJS_WORKERS_DOMAIN = "ariakit-nextjs.workers.dev";
// Production domain for Next.js app
const NEXTJS_PRODUCTION_DOMAIN = "nextjs.ariakit.com";
// Default port for the Next.js dev server. The dev-app script overrides this
// via the NEXTJS_PORT env variable when the default port is already in use.
const NEXTJS_DEFAULT_PORT = "3000";

/**
 * Regex pattern to match Next.js preview URLs. Matches:
 * /{framework}/previews/{example}/. `isNextjsPreviewId` then selects the ids of
 * Next.js previews. Examples:
 * - /react/previews/tabs/nextjs/
 * - /react/previews/menu-nextjs-app-router/
 * - /react/previews/menu-nextjs/nested/
 */
const PREVIEW_PATTERN = /^\/\w+\/previews\/(.+?)\/?$/;

// Next.js App Router convention files that should be auto-included in the
// source plugin
const NEXTJS_CONVENTION_FILES = [
  "layout.tsx",
  "page.tsx",
  "loading.tsx",
  "error.tsx",
  "not-found.tsx",
  "template.tsx",
  "default.tsx",
] as const;

type NextjsConventionFile = (typeof NEXTJS_CONVENTION_FILES)[number];

interface GetNextjsUrlFromRequestParams {
  requestUrl: string;
  path: string;
  /** Cloudflare environment bindings */
  env?: Record<string, string | undefined>;
}

/**
 * Derives the Next.js app URL from the current request URL. This allows dynamic
 * URL determination at runtime without needing build-time configuration. The
 * request query string is preserved.
 *
 * URL mapping:
 * - env.NEXTJS_URL (when valid) → {origin of NEXTJS_URL}
 * - localhost:* → http://localhost:{NEXTJS_PORT || 3000}
 * - {slug}-ariakit.{subdomain}.workers.dev →
 *   {slug}-ariakit-nextjs.{subdomain}.workers.dev
 * - ariakit.{subdomain}.workers.dev → ariakit-nextjs.{subdomain}.workers.dev
 * - {alias}.ariakit-preview.workers.dev → {alias}.ariakit-nextjs.workers.dev
 * - ariakit-preview.workers.dev → ariakit-nextjs.workers.dev
 * - next.ariakit.com → nextjs.ariakit.com
 * - ariakit.com and *.ariakit.com → nextjs.ariakit.com
 * - ariakit.org and *.ariakit.org → nextjs.ariakit.com (legacy, redirected
 *   during migration)
 */
export function getNextjsUrlFromRequest({
  requestUrl,
  path,
  env,
}: GetNextjsUrlFromRequestParams): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  try {
    const url = new URL(requestUrl);
    const { hostname, protocol, search } = url;
    // Copy the raw search string to keep repeated keys and encoded values that
    // shared example links can carry.
    const pathWithSearch = `${normalizedPath}${search}`;
    // Explicit override (used by Workers Previews so immutable commit preview
    // URLs pair with the matching Next.js deployment URL).
    if (env?.NEXTJS_URL) {
      try {
        const nextjsUrl = new URL(env.NEXTJS_URL);
        if (nextjsUrl.protocol === "http:" || nextjsUrl.protocol === "https:") {
          return `${nextjsUrl.origin}${pathWithSearch}`;
        }
      } catch {
        // Ignore invalid NEXTJS_URL and fall back to request hostname mapping.
      }
    }
    // Development: localhost
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "0.0.0.0"
    ) {
      const port = env?.NEXTJS_PORT || NEXTJS_DEFAULT_PORT;
      return `http://localhost:${port}${pathWithSearch}`;
    }
    // Preview deployment on workers.dev
    if (hostname.endsWith(".workers.dev")) {
      // Legacy dot-separated alias (e.g., pr-123.ariakit-preview.workers.dev)
      const legacyMatch = hostname.match(
        /^([^.]+)\.ariakit-preview\.workers\.dev$/,
      );
      if (legacyMatch) {
        const alias = legacyMatch[1];
        return `${protocol}//${alias}.${NEXTJS_WORKERS_DOMAIN}${pathWithSearch}`;
      }
      // Worker Preview URLs use `<slug>-<worker>.<subdomain>.workers.dev`.
      const workerMatch = hostname.match(
        /^(?:([^.]+)-)?ariakit(?:-preview)?\.([^.]+)\.workers\.dev$/,
      );
      if (workerMatch) {
        const [, slug, subdomain] = workerMatch;
        const prefix = slug ? `${slug}-` : "";
        return `${protocol}//${prefix}ariakit-nextjs.${subdomain}.workers.dev${pathWithSearch}`;
      }
      // No alias, use main workers domain
      return `${protocol}//${NEXTJS_WORKERS_DOMAIN}${pathWithSearch}`;
    }
    // Production or custom domain on ariakit.com (or legacy ariakit.org)
    if (
      hostname.endsWith(".ariakit.com") ||
      hostname === "ariakit.com" ||
      hostname.endsWith(".ariakit.org") ||
      hostname === "ariakit.org"
    ) {
      return `${protocol}//${NEXTJS_PRODUCTION_DOMAIN}${pathWithSearch}`;
    }
    // Fallback: replace hostname with production Next.js domain
    return `${protocol}//${NEXTJS_PRODUCTION_DOMAIN}${pathWithSearch}`;
  } catch {
    // If URL parsing fails, fallback to production
    return `https://${NEXTJS_PRODUCTION_DOMAIN}${normalizedPath}`;
  }
}

/**
 * Checks if a URL path is a Next.js preview that should be redirected.
 * @param pathname - The URL pathname to check
 * @returns The example ID if it's a Next.js preview, null otherwise
 */
export function getNextjsPreviewId(pathname: string): string | null {
  const match = pathname.match(PREVIEW_PATTERN);
  const previewId = match?.[1];
  if (!previewId) return null;
  if (!isNextjsPreviewId(previewId)) return null;
  return previewId;
}

export function isNextjsPreviewId(previewId: string) {
  const [rootSegment, ...nestedSegments] = previewId.toLowerCase().split("/");
  if (rootSegment?.includes("nextjs")) return true;
  // A recipe keeps its Next.js example in a nested folder, such as tabs/nextjs.
  // Only a folder that starts with the name counts, so a nested name that only
  // mentions Next.js stays in the Astro app.
  return nestedSegments.some((segment) => segment.startsWith("nextjs"));
}

/**
 * Checks if a filename is a Next.js App Router convention file.
 */
export function isNextjsConventionFile(
  filename: string,
): filename is NextjsConventionFile {
  return NEXTJS_CONVENTION_FILES.includes(filename as NextjsConventionFile);
}

/**
 * Finds sibling Next.js convention files in the same directory as the given
 * file. Returns absolute paths to existing convention files, excluding the
 * entry file itself.
 */
export async function findSiblingConventionFiles(
  entryFilePath: string,
): Promise<string[]> {
  const dir = dirname(entryFilePath);
  const entryFilename = basename(entryFilePath);
  const siblingFiles: string[] = [];
  for (const conventionFile of NEXTJS_CONVENTION_FILES) {
    if (conventionFile === entryFilename) continue;
    const filePath = join(dir, conventionFile);
    try {
      await fs.promises.access(filePath);
      siblingFiles.push(filePath);
    } catch {
      // File doesn't exist, skip
    }
  }
  return siblingFiles;
}

/**
 * Recursively finds nested route directories and their convention files.
 * Returns absolute paths to all convention files found in nested directories.
 */
export async function findNestedRouteFiles(baseDir: string): Promise<string[]> {
  const nestedFiles: string[] = [];
  const scanDirectory = async (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        // Skip special directories
        if (entry.name.startsWith(".")) continue;
        if (entry.name === "node_modules") continue;
        // Recursively scan subdirectory
        await scanDirectory(fullPath);
      } else if (entry.isFile() && isNextjsConventionFile(entry.name)) {
        nestedFiles.push(fullPath);
      }
    }
  };
  // Start scanning from subdirectories of the base directory
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(baseDir, { withFileTypes: true });
  } catch {
    return nestedFiles;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith(".")) continue;
    if (entry.name === "node_modules") continue;
    await scanDirectory(join(baseDir, entry.name));
  }
  return nestedFiles;
}
