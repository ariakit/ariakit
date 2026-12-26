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

// Production domain for Next.js app. Workers Previews of the Next.js Worker use
// its subdomains: <preview name>.nextjs.ariakit.com.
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

// Matches the Workers Preview hosts of the ariakit-preview Worker, such as
// pr-123.preview.ariakit.com. The preview deploy workflow gives the Next.js
// Worker's Preview the same name.
const PREVIEW_HOST_PATTERN = /^([^.]+)\.preview\.ariakit\.com$/;

// The staging host. The preview deploy workflow deploys main to it and to the
// Next.js Worker's Preview named main.
const STAGING_HOST = "preview.ariakit.com";
const STAGING_NEXTJS_PREVIEW_NAME = "main";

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

/**
 * Returns the origin of an absolute HTTP or HTTPS URL, or undefined for any
 * other value.
 */
function getHttpOrigin(value?: string) {
  if (!value) return;
  const url = URL.parse(value);
  if (!url) return;
  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  return url.origin;
}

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
 * - localhost:* → http://localhost:{NEXTJS_PORT || 3000}
 * - any other host with a valid NEXTJS_URL → the origin of NEXTJS_URL (the
 *   preview deploy workflow pairs each app Preview deployment with the Next.js
 *   deployment of the same commit)
 * - {name}.preview.ariakit.com → {name}.nextjs.ariakit.com
 * - preview.ariakit.com → main.nextjs.ariakit.com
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
    // Development: localhost
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "0.0.0.0"
    ) {
      const port = env?.NEXTJS_PORT || NEXTJS_DEFAULT_PORT;
      return `http://localhost:${port}${pathWithSearch}`;
    }
    const pairedOrigin = getHttpOrigin(env?.NEXTJS_URL);
    if (pairedOrigin) {
      return `${pairedOrigin}${pathWithSearch}`;
    }
    // Staging or a Workers Preview of the app without a paired Next.js
    // deployment
    const previewName =
      hostname === STAGING_HOST
        ? STAGING_NEXTJS_PREVIEW_NAME
        : hostname.match(PREVIEW_HOST_PATTERN)?.[1];
    if (previewName) {
      return `${protocol}//${previewName}.${NEXTJS_PRODUCTION_DOMAIN}${pathWithSearch}`;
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

/** Returns the page or the layout that shows a Next.js example. */
export function getNextjsEntryFile(dir: string) {
  const files = ["layout.tsx", "page.tsx"].map((file) => join(dir, file));
  return files.find((file) => fs.existsSync(file));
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
