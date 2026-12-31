/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { ts } from "ts-morph";
import { isInDirectory, toPosixPath } from "./path.ts";
import { PLUS_DIR } from "./plus-folder.ts";
import { getPreviewCodeUrl } from "./preview-code.ts";
import {
  COMPONENTS_PREVIEW_KIND,
  previewConfig,
  RECIPES_PREVIEW_KIND,
  SANDBOX_PREVIEW_KIND,
} from "./preview-config.ts";
import { discoverPreviews } from "./preview-discovery.ts";
import type {
  DiscoveredPreview,
  PreviewRootOptions,
} from "./preview-discovery.ts";
import { isInlinedFile, parseCode } from "./source-inline.ts";
import { collectSource } from "./source.ts";

// The search compares parts of this length, in one step for each part of the
// text, so it reads a build of 100 MB in seconds.
const PART_LENGTH = 32;

// Any piece of code with this length has a whole part, wherever the part
// starts.
const PIECE_LENGTH = PART_LENGTH * 2;

/**
 * Lines that a build takes out or changes: comments, imports, exports, types,
 * and the end tags of components. Other lines, such as a list of texts, are
 * also in the live preview, which everybody can see.
 */
const sourceOnlyLine =
  /^\s*(?:\/\/|\/?\*|\{\/\*|(?:import|export|interface|type)\s)|<\/[A-Z]/;

interface PlusFile {
  preview: string;
  name: string;
}

const entities: Record<string, string> = {
  lt: "<",
  gt: ">",
  amp: "&",
  quot: '"',
  apos: "'",
};

/** Decodes the escapes of JavaScript and HTML once. */
function decode(text: string) {
  return text
    .replace(/\\(?:u([\da-f]{4})|x([\da-f]{2}))/gi, (_, long, short) =>
      String.fromCharCode(Number.parseInt(long ?? short, 16)),
    )
    .replace(
      /&(?:#x([\da-f]{1,5})|#(\d{1,6})|(\w+));/gi,
      (all, hex, dec, name) => {
        if (name) return entities[name] ?? all;
        return String.fromCodePoint(Number.parseInt(hex ?? dec, hex ? 16 : 10));
      },
    );
}

/** Keeps only letters and digits, which no kind of escape changes. */
function normalize(text: string) {
  return text
    .replace(/\\(?:u[\da-f]{4}|x[\da-f]{2}|[nrt])/gi, "")
    .replace(/&(?:#\w+|\w+);/g, "")
    .replace(/[^\da-z]+/gi, "");
}

/**
 * Returns the text of a file as it is, and without the elements that a
 * highlighter puts between the words. These elements can be escaped twice, such
 * as in the JSON of an attribute.
 */
function getTexts(content: string) {
  const texts = [normalize(content)];
  let text = content;
  for (let i = 0; i < 3; i++) {
    texts.push(normalize(text.split(/<[^<>]*>/).join("")));
    const decoded = decode(text);
    if (decoded === text) break;
    text = decoded;
  }
  return texts;
}

/** Returns the places of the strings and the templates in the code. */
function getStringRanges(name: string, code: string) {
  const strings: Array<{ start: number; end: number }> = [];
  if (!/\.tsx?$/.test(name)) return strings;
  const file = parseCode(name, code);
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      // Without the comments before it, which are no part of the string.
      strings.push({ start: node.getStart(file), end: node.end });
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return strings;
}

/** Returns pieces of code that only its source can have. */
function getPieces(name: string, code: string) {
  // An example can show code as its content, which is in the live preview too.
  const strings = getStringRanges(name, code);
  let place = 0;
  const lines = code.split("\n").map((line) => {
    const text = normalize(line);
    const isInString = strings.some(
      ({ start, end }) => start < place && place < end,
    );
    place += line.length + 1;
    // The end of a comment has no words, so it would mark the code after it.
    const isSource = !!text && !isInString && sourceOnlyLine.test(line);
    return { text, isSource };
  });
  return lines.flatMap((_, start) => {
    let piece = "";
    let isSource = false;
    for (const line of lines.slice(start)) {
      piece += line.text;
      isSource ||= line.isSource;
      if (isSource && piece.length >= PIECE_LENGTH) return piece;
    }
    return [];
  });
}

/** Returns the names that a private file declares. */
function getOwnNames(name: string, code: string) {
  const names = new Set<string>();
  if (!/\.tsx?$/.test(name)) return names;
  const visit = (node: ts.Node) => {
    const isDeclaration =
      ts.isFunctionDeclaration(node) ||
      ts.isVariableDeclaration(node) ||
      ts.isClassDeclaration(node);
    if (isDeclaration && node.name && ts.isIdentifier(node.name)) {
      names.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(parseCode(name, code));
  return names;
}

/**
 * Returns the names that public code or a file of a build declares, without the
 * number that a bundler adds to a name that two files have. It also returns
 * words from comments, such as in "let the", because a parser would take long
 * for a whole build, and these words are no names of a private file.
 */
function getDeclaredNames(code: string) {
  const declaration = /\b(?:function|const|let|var|class)\s+([A-Za-z_]\w*)/g;
  return new Set(
    Array.from(code.matchAll(declaration), ([, name = ""]) => name),
  );
}

// One or two names can be in the code of a package too. A bundler takes out the
// names that nothing uses, so a file never has to have all of them.
const MIN_NAMES = 3;

/** Creates a search for many pieces at once. */
function createSearch(pieces: Iterable<string>) {
  const piecesByPart = new Map<string, Set<string>>();
  for (const piece of pieces) {
    // The search reads one part of the text after the other, so one of them
    // starts in the first part of a piece. More parts would take minutes for a
    // file with a long list.
    for (let i = 0; i < PART_LENGTH; i++) {
      const part = piece.slice(i, i + PART_LENGTH);
      const others = piecesByPart.get(part) ?? new Set();
      piecesByPart.set(part, others.add(piece));
    }
  }
  return (content: string) => {
    const found = new Set<string>();
    for (const text of getTexts(content)) {
      for (let i = 0; i + PART_LENGTH <= text.length; i += PART_LENGTH) {
        const candidates = piecesByPart.get(text.slice(i, i + PART_LENGTH));
        for (const piece of candidates ?? []) {
          if (!found.has(piece) && text.includes(piece)) found.add(piece);
        }
      }
    }
    return found;
  };
}

interface CollectedFile extends PlusFile {
  path: string;
  texts: string[];
}

/** Reads the components, the style recipes, and the helpers with Plus. */
function readPlusParts(srcDir: string) {
  const cwd = join(srcDir, PLUS_DIR, "ui");
  return globSync("**/*.{css,ts,tsx}", { cwd }).map((file): CollectedFile => {
    const path = join(cwd, file);
    const texts = [readFileSync(path, "utf8")];
    return { preview: "ui", name: toPosixPath(file), path, texts };
  });
}

/** Returns the files of an example, without the free ones of `@ariakit/ui`. */
async function getOwnFiles(
  srcDir: string,
  { id, entryFiles }: DiscoveredPreview,
) {
  const entries = Object.values(entryFiles);
  const sources = await Promise.all(
    entries.map((entry) => collectSource({ entry, folders: true })),
  );
  const isShared = (path: string) =>
    isInlinedFile(path) && !isInDirectory(path, join(srcDir, PLUS_DIR));
  return sources.flatMap(({ files, sources }) =>
    Object.entries(files)
      .filter(([, file]) => !isShared(file.id))
      .map(([name, file]): CollectedFile => ({
        preview: id,
        name,
        path: file.id,
        // The code as we write it, and as the site shows it.
        texts: [sources[file.id]?.content ?? "", file.content],
      })),
  );
}

export interface FindPlusCodeParams {
  /** The `src` folder of the app. */
  srcDir: string;
  roots: PreviewRootOptions[];
  /** The folder with all files of the build. */
  buildDir: string;
  /** Other folders with code that everybody can see. */
  publicDirs?: string[];
}

/**
 * Searches a build of the site for the code of the examples and the components
 * that need Ariakit Plus. Returns a line for each file that has some, without
 * the code, because everybody can read the logs of CI. The compiled CSS and
 * JavaScript of the previews are public, because each browser needs them. They
 * are minified, so a file with the names of the source is a problem too.
 */
export async function findPlusCode({
  roots,
  buildDir,
  publicDirs = [],
  ...params
}: FindPlusCodeParams) {
  // The imports of the examples lead to real paths too.
  const srcDir = realpathSync(params.srcDir);
  const previews = await discoverPreviews({ srcDir, roots });
  const plusPreviews = previews.filter(({ metadata }) => metadata.plus);
  if (!plusPreviews.length) return { examples: 0, problems: [] };
  if (!existsSync(buildDir)) {
    throw new Error(`There is no build in ${buildDir}`);
  }

  // The page of a Next.js example is in another workspace.
  const unknown = plusPreviews.find(
    ({ entryFiles }) => !Object.keys(entryFiles).length,
  );
  if (unknown) {
    throw new Error(`The check cannot read the example ${unknown.id}`);
  }

  // Sandboxes and figures are no examples, so an import there makes nothing
  // free.
  const exampleKinds = [RECIPES_PREVIEW_KIND, COMPONENTS_PREVIEW_KIND];
  const freePreviews = previews.filter(
    ({ source, metadata }) =>
      !metadata.plus && exampleKinds.some((kind) => kind === source),
  );
  const collect = async (previews: DiscoveredPreview[]) => {
    const files = previews.map((preview) => getOwnFiles(srcDir, preview));
    return (await Promise.all(files)).flat();
  };
  const freeFiles = await collect(freePreviews);
  const freePaths = new Set(freeFiles.map(({ path }) => path));
  const plusFiles = [
    ...(await collect(plusPreviews)),
    ...readPlusParts(srcDir),
  ];
  // A free example can have the same helper.
  const ownFiles = plusFiles.filter(({ path }) => !freePaths.has(path));
  const filesByPiece = new Map<string, PlusFile>();
  for (const { preview, name, texts } of ownFiles) {
    for (const piece of texts.flatMap((text) => getPieces(name, text))) {
      filesByPiece.set(piece, { preview, name });
    }
  }

  const namesByFile = new Map<PlusFile, Set<string>>();
  for (const { preview, name, texts } of ownFiles) {
    const names = texts.flatMap((text) => [...getOwnNames(name, text)]);
    namesByFile.set({ preview, name }, new Set(names));
  }

  // Many examples start with the same lines, and a page can show a free one.
  const searchPublic = createSearch(filesByPiece.keys());
  const publicTexts = freeFiles.flatMap(({ texts }) => texts);
  // A sandbox can show the code of its example next to it.
  for (const { name, texts } of ownFiles) {
    for (const text of texts) {
      for (const { start, end } of getStringRanges(name, text)) {
        publicTexts.push(text.slice(start, end));
      }
    }
  }
  const plusPaths = new Set(ownFiles.map(({ path }) => path));
  for (const dir of [srcDir, ...publicDirs]) {
    for (const file of globSync("**/*.{css,ts,tsx,astro,mdx}", { cwd: dir })) {
      const path = join(dir, file);
      if (plusPaths.has(path)) continue;
      // The private repository also has files that no page shows.
      if (isInDirectory(path, join(srcDir, PLUS_DIR))) continue;
      publicTexts.push(readFileSync(path, "utf8"));
    }
  }
  for (const piece of publicTexts.flatMap((text) => [...searchPublic(text)])) {
    filesByPiece.delete(piece);
  }
  const publicNames = getDeclaredNames(publicTexts.join("\n"));
  for (const [file, names] of namesByFile) {
    namesByFile.set(file, names.difference(publicNames));
  }

  const problems = new Set<string>();
  const search = createSearch(filesByPiece.keys());
  const pagesOfPlus = plusPreviews.flatMap(({ id, frameworks }) =>
    frameworks.map((framework) =>
      getPreviewCodeUrl({ framework, sourceName: id, fileName: "index.tsx" }),
    ),
  );
  for (const entry of globSync("**/*", {
    cwd: buildDir,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = toPosixPath(relative(buildDir, path));
    if (pagesOfPlus.some((page) => `/${name}`.includes(page))) {
      problems.add(`${name} is a page with the code of a Plus example`);
    }
    if (/\.(?:png|jpg|ico|woff2|wasm)$/.test(name)) continue;
    const content = readFileSync(path, "utf8");
    for (const piece of search(content)) {
      const file = filesByPiece.get(piece);
      if (!file) continue;
      problems.add(`${name} has code of ${file.preview} (${file.name})`);
    }
    if (!/\.m?js$/.test(name)) continue;
    const declaredNames = getDeclaredNames(content);
    for (const [file, names] of namesByFile) {
      if (names.intersection(declaredNames).size < MIN_NAMES) continue;
      problems.add(
        `${name} has the names of ${file.preview} (${file.name}), so it is not minified`,
      );
    }
  }
  const examples = plusPreviews.filter(
    ({ source }) => source !== SANDBOX_PREVIEW_KIND,
  );
  return { examples: examples.length, problems: [...problems] };
}

if (import.meta.main) {
  const srcDir = join(import.meta.dirname, "..");
  const rootDir = join(srcDir, "../..");
  const { examples, problems } = await findPlusCode({
    srcDir,
    roots: previewConfig.roots,
    buildDir: join(rootDir, "app/.cloudflare/output/v1"),
    publicDirs: [
      join(rootDir, "nextjs/app"),
      join(rootDir, "packages/ariakit-ui/src"),
    ],
  });
  if (problems.length) {
    console.error(`The build has code that needs Ariakit Plus:\n`);
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(
    `The build has no code of the ${examples} Plus examples and their components.`,
  );
}
