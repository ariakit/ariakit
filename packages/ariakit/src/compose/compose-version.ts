// Writes the files of a composition as a version has them, with a manifest. So
// the rest of the program does not need to know who made a file.
import type { FileId, FileInfo, Manifest, VersionFiles } from "../protocol.ts";
import { joinPieces } from "./compose.ts";
import type { ComposedFile, ComposedPiece, Composition } from "./compose.ts";
import { formatCode } from "./format-code.ts";

export interface ComposedVersion {
  /** Only with the composed files, and with their components as items. */
  manifest: Manifest;
  files: VersionFiles;
  /** The pieces of each file, in the order of its text. */
  pieces: Record<FileId, ComposedPiece[]>;
  /** The names of the components, such as `button`. */
  components: string[];
  /** The CSS files, in the order in which they must be imported. */
  styleOrder: FileId[];
  /** The part for the stylesheet of the person. */
  globals: string;
}

/** The name of a composed file in a version. */
export function getComposedId(path: string): FileId {
  return path.endsWith(".css") ? `styles/${path}` : `components/${path}`;
}

function getPackageName(path: string) {
  const parts = path.split("/");
  return parts.slice(0, path.startsWith("@") ? 2 : 1).join("/");
}

/** The packages of a file for which the version has a range. */
function getPackages({ packages }: ComposedFile, ranges: Manifest["packages"]) {
  const names = [...new Set(packages.map(getPackageName))];
  const typeNames = names.map(
    (name) => `@types/${name.replace(/^@(.+)\//, "$1__")}`,
  );
  const hasRange = (name: string) => Object.hasOwn(ranges, name);
  const normal = names.filter(hasRange);
  const dev = typeNames.filter(hasRange);
  return {
    ...(normal.length && { packages: normal }),
    ...(dev.length && { devPackages: dev }),
  };
}

function getExports(pieces: ComposedPiece[]) {
  return pieces.flatMap(({ name, text, isExported }) => {
    if (!isExported) return [];
    if (name) return name;
    // Such as `export type { Name } from "package"`.
    const [, names = ""] = /^export (?:type )?\{([^}]*)\}/m.exec(text) ?? [];
    return names
      .split(",")
      .map((item) => item.trim().split(/\s+/).at(-1) ?? "")
      .filter(Boolean);
  });
}

/** Finds the files that need `"use client"`, as `FileInfo.client` says. */
function getClientPaths(files: ComposedFile[]) {
  const clientPaths = new Set(
    files
      .filter(({ path, callsHook }) => callsHook || path.endsWith(".tsx"))
      .map(({ path }) => path),
  );
  // A set also visits what the loop adds.
  for (const clientPath of clientPaths) {
    for (const { path, uses } of files) {
      if (uses.has(clientPath)) {
        clientPaths.add(path);
      }
    }
  }
  return clientPaths;
}

/** The files that some files need, with themselves. */
export function getNeededIds(own: FileId[], files: Manifest["files"]) {
  const ids = new Set(own);
  // A set also visits what the loop adds.
  for (const needed of ids) {
    for (const target of Object.values(files[needed]?.imports ?? {})) {
      ids.add(target);
    }
  }
  return [...ids].sort();
}

/** Writes the text of a file, with the new code in our format. */
async function writeFile(file: ComposedFile) {
  const [header, ...parts] = await Promise.all([
    file.path.endsWith(".css") ? file.header : formatCode(file.header),
    ...file.pieces.map(({ isNew, text }) => (isNew ? formatCode(text) : text)),
  ]);
  const pieces = file.pieces.map((piece, index) => ({
    ...piece,
    text: parts[index] ?? piece.text,
  }));
  const code = [header, joinPieces(pieces)].filter(Boolean).join("\n\n");
  return { file, pieces, text: `${code}\n` };
}

function getFileInfo(
  { file, pieces }: Awaited<ReturnType<typeof writeFile>>,
  ranges: Manifest["packages"],
): FileInfo {
  const imports = Array.from(
    file.imports,
    ([importText, path]) => [importText, getComposedId(path)] as const,
  );
  return {
    imports: Object.fromEntries(imports),
    ...getPackages(file, ranges),
    exports: getExports(pieces),
    license: file.plus ? "Ariakit Plus" : "MIT",
  };
}

/** A file on its own, such as a helper for the server. */
export async function writeModule(file: ComposedFile, manifest: Manifest) {
  const written = await writeFile(file);
  return {
    text: written.text,
    info: getFileInfo(written, manifest.packages),
  };
}

/** `manifest` is the one of the version that has the model. */
export async function composeVersion(
  { files: composedFiles, components, styleOrder, globals }: Composition,
  manifest: Manifest,
): Promise<ComposedVersion> {
  const clientPaths = getClientPaths(composedFiles);
  const infos: Manifest["files"] = {};
  const files: VersionFiles = {};
  const pieces: ComposedVersion["pieces"] = {};
  const written = await Promise.all(composedFiles.map(writeFile));
  for (const item of written) {
    const { path } = item.file;
    const id = getComposedId(path);
    infos[id] = {
      ...getFileInfo(item, manifest.packages),
      ...(clientPaths.has(path) && { client: true }),
    };
    files[id] = item.text;
    pieces[id] = item.pieces;
  }
  const items: Manifest["items"] = {};
  for (const name of components) {
    const item = manifest.items[`ui/${name}`];
    const entry: FileId = `components/${name}.tsx`;
    if (!item) continue;
    const css: FileId = `styles/${name}.css`;
    items[`ui/${name}`] = {
      ...item,
      entry,
      own: [entry, ...(infos[css] ? [css] : [])],
    };
  }
  return {
    manifest: { ...manifest, items, files: infos },
    files,
    pieces,
    components,
    styleOrder: styleOrder.map(getComposedId),
    globals,
  };
}
