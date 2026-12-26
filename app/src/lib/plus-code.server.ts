/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { FileId, Item, Manifest, Name } from "ariakit/protocol";
import { getPreviewCode, getPreviewCodeLanguage } from "./preview-code.ts";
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

/** Splits `a/b/c.tsx` into the folder `a/b` and the name `c.tsx`. */
function splitPath(path: string) {
  const index = path.lastIndexOf("/");
  return {
    dir: path.slice(0, Math.max(index, 0)),
    base: path.slice(index + 1),
  };
}

/** Whether a file of a version needs Ariakit Plus. */
function isPlusId({ files }: Manifest, id: FileId) {
  return files[id]?.license === "Ariakit Plus";
}

/** The files with Ariakit Plus that an example has from our components. */
function getPlusParts(manifest: Manifest, { files }: Item) {
  const styles = files.flatMap((id) => manifest.files[id]?.styles ?? []);
  return [...files, ...styles].filter(
    (id) => !id.startsWith("examples/") && isPlusId(manifest, id),
  );
}

interface FindFileIdParams {
  manifest: Manifest;
  name: Name;
  item: Item;
  file: string;
}

/** Finds the file of a version by the name that the site shows. */
function findFileId({ manifest, name, item, file }: FindFileIdParams) {
  const { own, entry } = item;
  // `getFileId` writes `dialog/index.tsx` as `dialog.tsx`.
  const id = `examples/${name}/${file}`.replace(
    /\/index((?:\.server)?\.tsx?)$/,
    "$1",
  );
  // The site shows a helper from another folder, such as the one of the recipe,
  // by its name alone.
  const isHelper = (ownId: FileId) => {
    if (ownId === entry) return false;
    if (ownId.startsWith(`examples/${name}/`)) return false;
    return splitPath(ownId).base === file;
  };
  return (
    own.find((ownId) => ownId === id) ??
    own.find(isHelper) ??
    getPlusParts(manifest, item).find(
      (partId) => splitPath(partId).base === file,
    )
  );
}

interface GetShownNameParams extends Omit<FindFileIdParams, "file"> {
  id: FileId;
}

/** The name that the site shows for a file of a version. */
function getShownName({ manifest, name, item, id }: GetShownNameParams) {
  if (id === item.entry) return "index.tsx";
  if (id === `examples/${name}.server.ts`) return "index.server.ts";
  const start = `examples/${name}/`;
  if (id.startsWith(start)) return id.slice(start.length);
  const { base } = splitPath(id);
  // The site has all free helpers in one file, and a component in one file with
  // its style recipe. See `getInlinedFileName`.
  const isFreeHelper = id.startsWith("utils/") && !isPlusId(manifest, id);
  if (isFreeHelper && !base.includes(".server.")) return "utils.ts";
  if (!id.startsWith("components/")) return base;
  return base.replace(/\.styles\.ts$/, ".tsx");
}

interface ReplaceImportsParams extends FindFileIdParams {
  id: FileId;
}

// The formatter of a version writes all imports with these spaces and quotes.
const importPattern = /(\bfrom |\bimport |\bimport\()"([^"\n]+)"/g;

/** Writes the paths of the imports as the site shows them: `./button.tsx`. */
function replaceImports(
  code: string,
  { manifest, name, item, id, file }: ReplaceImportsParams,
) {
  const imports = manifest.files[id]?.imports ?? {};
  const depth = file.split("/").length - 1;
  const folder = "../".repeat(depth) || "./";
  return code.replace(importPattern, (text, start: string, path: string) => {
    const target = Object.hasOwn(imports, path) && imports[path];
    if (!target) return text;
    const shownName = getShownName({ manifest, name, item, id: target });
    return `${start}"${folder}${shownName}"`;
  });
}

/**
 * Reads the code of a file of an example from the newest saved version, or
 * returns null when that version does not have it.
 */
async function readCode(store: VersionStore, name: Name, file: string) {
  const list = await readVersionList(store);
  if (!list) return null;
  const manifest = await readManifest(store, list.latest);
  const item = Object.hasOwn(manifest.items, name) && manifest.items[name];
  if (!item) return null;
  const id = findFileId({ manifest, name, item, file });
  if (!id) return null;
  // A Plus example can have a helper of a free one. The example can also be
  // free in the saved version, and need Plus since then.
  const plusName = id.startsWith("examples/") ? name : "ui";
  const files = isPlusId(manifest, id)
    ? await readPlusFiles(store, list.latest, plusName)
    : await readFiles(store, list.latest);
  const code = files[id];
  if (code == null) return null;
  return replaceImports(code, { manifest, name, item, id, file });
}

export interface PlusCodeParams {
  /**
   * `name` is the id of the preview, and `file` is the name that the file has
   * on the site, such as `index.tsx`.
   */
  search: URLSearchParams;
  store: VersionStore;
  isSignedIn: boolean;
  /** Asks whether the person has Ariakit Plus. */
  hasPlus: () => Promise<boolean>;
  /** The headers that each answer passes on, such as a new session cookie. */
  headers?: HeadersInit;
}

/**
 * Answers with the highlighted lines of a file of a Plus example, in the format
 * of the partial pages of the free ones. The build of the site does not have
 * the code, so it comes from the newest saved version.
 */
export async function answerPlusCode({
  search,
  store,
  isSignedIn,
  hasPlus,
  headers,
}: PlusCodeParams) {
  const refuse = (error: PlusCodeError) =>
    privateJson({ error }, { status: statuses[error], headers });
  if (!isSignedIn) return refuse("signedOut");
  if (!(await hasPlus())) return refuse("plus");
  const file = search.get("file") ?? "";
  const code = await readCode(store, search.get("name") ?? "", file);
  if (code == null) return refuse("unsaved");
  // A module of its own, so that Shiki loads only for this answer.
  const { highlight } = await import("@ariakit/ui/utils/highlight.server");
  const language = getPreviewCodeLanguage(file);
  const response = new Response(
    highlight(getPreviewCode(code), language).html,
    {
      headers,
    },
  );
  response.headers.set("content-type", "text/html; charset=utf-8");
  response.headers.set("cache-control", "private, no-store");
  return response;
}
