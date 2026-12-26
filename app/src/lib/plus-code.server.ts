/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { FileId, Name } from "ariakit/protocol";
import { getPreviewCode } from "./preview-code.ts";
import { privateJson } from "./private-route.ts";
import type { VersionStore } from "./versions.ts";
import {
  readFiles,
  readManifest,
  readPlusFiles,
  readVersionList,
} from "./versions.ts";

/**
 * Why a person gets no code: `signedOut` and `plus` need something from the
 * person, and `unsaved` means that no saved version has the file yet.
 */
export type PlusCodeError = "signedOut" | "plus" | "unsaved";

const statuses: Record<PlusCodeError, number> = {
  signedOut: 401,
  plus: 403,
  unsaved: 404,
};

/** The path that the site shows for a file of a version, from the example. */
function getShownPath(name: Name, id: FileId) {
  const start = `examples/${name}/`;
  if (id.startsWith(start)) return id.slice(start.length);
  // `getFileId` writes `dialog/index.server.ts` as `dialog.server.ts`.
  if (id === `examples/${name}.server.ts`) return "index.server.ts";
  const base = id.slice(id.lastIndexOf("/") + 1);
  // The site shows a helper from another folder, such as the one of the recipe,
  // by its name alone.
  if (id.startsWith("examples/")) return base;
  // The folders of our components, next to the example, as in
  // `getInlinedFilePath`.
  return id.startsWith("utils/") ? `ui/utils/${base}` : `ui/${base}`;
}

// The formatter of a version writes all imports with these spaces and quotes.
const importPattern = /(\bfrom |\bimport |\bimport\()"([^"\n]+)"/g;

/**
 * Writes the paths of the imports of the entry file as the site shows them,
 * such as `./ui/button.tsx`.
 */
function replaceImports(
  code: string,
  imports: Record<string, FileId>,
  name: Name,
) {
  return code.replace(importPattern, (text, start: string, path: string) => {
    const target = Object.hasOwn(imports, path) && imports[path];
    if (!target) return text;
    return `${start}"./${getShownPath(name, target)}"`;
  });
}

/**
 * Reads the code of the entry file of an example from the newest saved version,
 * or returns null when that version does not have it.
 */
async function readCode(store: VersionStore, name: Name) {
  const list = await readVersionList(store);
  if (!list) return null;
  const manifest = await readManifest(store, list.latest);
  const item = Object.hasOwn(manifest.items, name) && manifest.items[name];
  // The manifest also has the components, which no card shows.
  if (!item || item.type !== "example") return null;
  const { entry } = item;
  const { license, imports = {} } = manifest.files[entry] ?? {};
  // The example can be free in the saved version, and need Plus since then.
  const isFree = license === "MIT";
  const files = isFree
    ? await readFiles(store, list.latest)
    : await readPlusFiles(store, list.latest, name);
  const code = files[entry];
  if (code == null) return null;
  return replaceImports(code, imports, name);
}

export interface PlusCodeParams {
  /** The id of the preview. */
  name: string;
  store: VersionStore;
  isSignedIn: boolean;
  /** Asks whether the person has Ariakit Plus. */
  hasPlus: () => Promise<boolean>;
  /** The headers that each answer passes on, such as a new session cookie. */
  headers?: HeadersInit;
}

/**
 * Answers with the highlighted lines of the entry file of a Plus example, in
 * the format of the partial pages of the free ones. The build of the site does
 * not have the code, so it comes from the newest saved version.
 */
export async function answerPlusCode({
  name,
  store,
  isSignedIn,
  hasPlus,
  headers,
}: PlusCodeParams) {
  const refuse = (error: PlusCodeError) =>
    privateJson({ error }, { status: statuses[error], headers });
  if (!isSignedIn) return refuse("signedOut");
  if (!(await hasPlus())) return refuse("plus");
  const code = await readCode(store, name);
  if (code == null) return refuse("unsaved");
  // A module of its own, so that Shiki loads only for this answer.
  const { highlight } = await import("@ariakit/ui/utils/highlight.server");
  const { html } = highlight(getPreviewCode(code), "tsx");
  const response = new Response(html, { headers });
  response.headers.set("content-type", "text/html; charset=utf-8");
  response.headers.set("cache-control", "private, no-store");
  return response;
}
