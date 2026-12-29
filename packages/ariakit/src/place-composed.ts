// Writes composed files as a project needs them, with its folders and imports.
import { posix } from "node:path";
import type { PlacedFiles } from "./change-files.ts";
import {
  composeVersion,
  getComposedId,
  writeModule,
} from "./compose/compose-version.ts";
import type { ComposedVersion } from "./compose/compose-version.ts";
import { BASE_CSS, createComposer } from "./compose/compose.ts";
import type { Whole } from "./compose/compose.ts";
import type { Model } from "./compose/model.ts";
import { getImportedNames } from "./merge-imports.ts";
import { getIds, placeFiles, placePath } from "./place-files.ts";
import type {
  FileId,
  FilesAnswer,
  Folders,
  Manifest,
  VersionFiles,
} from "./protocol.ts";
import type { ImportConfig } from "./source.ts";
import { splitCode } from "./split-code.ts";

export interface ComposeProjectParams {
  model: Model;
  /** The manifest of the answer with the model. */
  manifest: Manifest;
  settings: ImportConfig;
  /** The names of all dependencies of the project. */
  packages: string[];
}

export interface ComposedProject extends PlacedFiles {
  version: ComposedVersion;
}

interface ComposeParams {
  components: string[];
  whole?: Whole;
  /** Our files that the project has, so that new imports look the same. */
  existing?: Record<FileId, string>;
}

/** The path of a composed file in the project. */
export function placeComposedPath(id: FileId, folders: Folders) {
  return placePath({ id, manifest: { items: {} }, folders });
}

/**
 * Tailwind CSS must also find the classes in a folder that Git ignores, or in
 * another package of a monorepo.
 */
function addSources(css: string, { styles, components, examples }: Folders) {
  const paths = new Set(
    [components, examples].map(
      (folder) => posix.relative(styles, folder) || ".",
    ),
  );
  const lines = Array.from(paths, (path) => {
    const start = path.startsWith(".") ? "" : "./";
    return `@source "${start}${path}";`;
  });
  // The imports must come first.
  const end = css.indexOf("\n");
  return `${css.slice(0, end)}\n${lines.join("\n")}${css.slice(end)}`;
}

/** Composes the files for sets of components, always for the same project. */
export function createProjectComposer({
  model,
  manifest,
  settings,
  packages,
}: ComposeProjectParams) {
  const composer = createComposer(model);
  const baseCss = getComposedId(BASE_CSS);
  return {
    /** Returns all components of the project after an `add`. */
    add: composer.add,

    /**
     * The files of the examples in an answer, for a project with these composed
     * files. A helper that an example imports is in another file there, such as
     * in `ui.ts`. One for the server is a file of its own, and it belongs to
     * the person, as the example.
     */
    async getExamples(
      files: VersionFiles,
      composed: Manifest,
    ): Promise<Pick<FilesAnswer, "manifest" | "files">> {
      const infos = { ...manifest.files };
      const texts = { ...files };
      // An agent gets the helpers of an example, but not its code.
      const ids = Object.values(manifest.items).flatMap(({ type, own }) =>
        type === "example" ? own : [],
      );
      for (const id of new Set(ids)) {
        const info = manifest.files[id];
        if (!info) continue;
        const names = getImportedNames(splitCode(id, files[id] ?? "").head);
        const imports = { ...info.imports };
        for (const [text, target] of Object.entries(info.imports)) {
          // A composed style recipe has no file with this ending.
          const isStyles = target.endsWith(".styles.ts");
          if (!target.startsWith("utils/") && !isStyles) continue;
          if (target.endsWith(".server.ts")) {
            const file = composer.composeModule(target);
            const helper = await writeModule(file, manifest);
            infos[target] = helper.info;
            texts[target] = helper.text;
            continue;
          }
          if (files[id] == null) continue;
          const needed = names.filter(({ from }) => from === text);
          const found = getIds(composed.files).find((other) => {
            const { exports = [] } = composed.files[other] ?? {};
            return needed.every(({ imported }) => exports.includes(imported));
          });
          if (!needed.length || !found) {
            throw new Error(`Nothing has what ${id} imports from ${target}`);
          }
          imports[text] = found;
        }
        infos[id] = { ...info, imports };
      }
      const allInfos = { ...infos, ...composed.files };
      return { manifest: { ...manifest, files: allInfos }, files: texts };
    },

    async compose({
      components,
      whole,
      existing,
    }: ComposeParams): Promise<ComposedProject> {
      const composition = composer.compose({ components, whole });
      const version = await composeVersion(composition, manifest);
      const { folders, imports, endings, useClient } = settings;
      const files = placeFiles({
        manifest: version.manifest,
        files: version.files,
        folders,
        imports,
        endings,
        useClient,
        packages,
        existing,
      });
      const pieces: PlacedFiles["pieces"] = {};
      for (const id of getIds(version.files)) {
        const path = placeComposedPath(id, folders);
        const text = files[path];
        if (text == null) continue;
        pieces[path] = version.pieces[id] ?? [];
        if (id === baseCss) {
          files[path] = addSources(text, folders);
        }
      }
      return { texts: files, pieces, version };
    },
  };
}
