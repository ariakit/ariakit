/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { basename, dirname, join, relative } from "node:path";
import { fileIdSchema } from "ariakit/protocol";
import type { FileId } from "ariakit/protocol";
import { removeFrameworkSuffix } from "./framework.ts";
import { isInDirectory, toPosixPath } from "./path.ts";
import {
  COMPONENTS_PREVIEW_KIND,
  previewConfig,
  RECIPES_PREVIEW_KIND,
} from "./preview-config.ts";
import { resolvePreviewRoots } from "./preview-discovery.ts";
import { getInlinedFileName, isInlinedFile } from "./source-inline.ts";

/** A version has only the React components. */
export const inlineOptions = { styleComponents: true, separateFiles: true };

const exampleKinds: string[] = [RECIPES_PREVIEW_KIND, COMPONENTS_PREVIEW_KIND];

/** The folders of the examples that a version has. */
export const examplePreviewConfig = {
  roots: previewConfig.roots.filter((root) => exampleKinds.includes(root.kind)),
};

/** The folder of the examples that are pages of a Next.js app. */
export function getNextjsExamplesDir(source: string) {
  return join(source, "nextjs/app");
}

function getInlinedKind(id: string) {
  const folder = basename(dirname(id));
  if (folder === "components") return "components";
  if (folder !== "styles") return "utils";
  // A style recipe is in the file of its component or next to the components,
  // because both are code that a person edits.
  return id.endsWith(".css") ? "styles" : "components";
}

function getExamplePath(source: string, id: string) {
  const roots = resolvePreviewRoots({
    srcDir: join(source, "app/src"),
    roots: examplePreviewConfig.roots,
  });
  const nextjsDir = getNextjsExamplesDir(source);
  for (const { dir, idPrefix } of [...roots, { dir: nextjsDir }]) {
    if (!isInDirectory(id, dir)) continue;
    const path = toPosixPath(relative(dir, id));
    return idPrefix ? `${idPrefix}/${path}` : path;
  }
  throw new Error(`${id} is in no folder of a version`);
}

/**
 * Returns the name that a source file has in a version. The `source` is the
 * folder of the checkout.
 */
export function getFileId(source: string, id: string): FileId {
  const getName = () => {
    if (isInlinedFile(id)) {
      return `${getInlinedKind(id)}/${getInlinedFileName(id, inlineOptions)}`;
    }
    const path = removeFrameworkSuffix(getExamplePath(source, id));
    // `dialog/index.tsx` becomes `dialog.tsx`.
    return `examples/${path.replace(/\/index((?:\.server)?\.tsx?)$/, "$1")}`;
  };
  const result = fileIdSchema.safeParse(getName());
  if (!result.success) {
    throw new Error(`${getName()} is no name for a file (from ${id})`);
  }
  return result.data;
}

/**
 * Fails when two files would get one path in a project. Projects can leave out
 * the endings of imports, and some systems ignore the case of a name.
 */
export function assertFileNames(ids: FileId[]) {
  const names = new Map<string, FileId>();
  for (const id of ids) {
    if (id.startsWith("examples/")) continue;
    const kind = id.startsWith("styles/") ? "styles" : "code";
    const stem = basename(id).replace(/\.[^.]+$/, "");
    const key = `${kind}/${stem.toLowerCase()}`;
    const previous = names.get(key);
    if (previous) {
      throw new Error(
        `${previous} and ${id} have the same name. Rename one of them.`,
      );
    }
    names.set(key, id);
  }
}
