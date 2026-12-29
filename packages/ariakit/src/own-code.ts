// Decides where the code of a person goes when our code that uses it moves to
// another file.
import type { ComposedPiece } from "./compose/compose.ts";
import { isImporting } from "./import-graph.ts";
import type { ImportGraph } from "./import-graph.ts";
import { getUsedNames, hasExport, splitCode } from "./split-code.ts";
import type { CodeBlock } from "./split-code.ts";

/** A statement of a new file. */
export interface NewBlock {
  text: string;
  /** The file that the person had it in. */
  from?: string;
  /** The key of our piece. The code of the person has none. */
  key?: ComposedPiece["key"];
  /** Whether it is also still in its old file, or in another new one. */
  isCopy?: boolean;
}

export type NewBlocks = Map<string, NewBlock[]>;

export function getDeclaredNames(path: string, text: string) {
  return splitCode(path, text).blocks.flatMap(({ names }) => names);
}

export interface KeepOrderParams {
  path: string;
  blocks: NewBlock[];
  /** The statements of a file as the person has it. */
  getStatements: (path: string) => CodeBlock[] | undefined;
}

/**
 * Keeps code above what uses it when the person has it there. Our code gets our
 * order again, so a constant could come below the code that needs it.
 */
export function keepOrder({ path, blocks, getStatements }: KeepOrderParams) {
  const items = blocks.map((block) => {
    const from = block.from ?? path;
    const names = getDeclaredNames(path, block.text);
    const index = getStatements(from)?.findIndex(
      (statement) =>
        statement.text === block.text ||
        statement.names.some((name) => names.includes(name)),
    );
    return { block, from, names, index: index ?? -1 };
  });
  type Item = (typeof items)[number];
  const isAbove = (item: Item, other: Item) =>
    item.from === other.from && item.index >= 0 && item.index < other.index;
  const theirItems = items.toSorted((a, b) => a.index - b.index);
  const found = new Set<Item>();
  const sorted: NewBlock[] = [];
  const add = (item: Item) => {
    if (found.has(item)) return;
    found.add(item);
    const words = getUsedNames(item.block.text);
    for (const other of theirItems) {
      if (!isAbove(other, item)) continue;
      if (other.names.some((name) => words.has(name))) {
        add(other);
      }
    }
    sorted.push(item.block);
  };
  items.forEach(add);
  return sorted;
}

export interface PlaceOwnCodeParams {
  /** The new files. The code of the person is still in its old one. */
  newBlocks: NewBlocks;
  /** The old file with the code of the person. */
  from: string;
  /** The imports between our new files. */
  graph: ImportGraph;
  /** The new file of a name of ours that the old file has or imports. */
  findHome: (name: string, from: string) => string | undefined;
}

/**
 * Moves the code of the person along with ours that uses it.
 *
 * It goes into a file that all the others that need it can import. If it stayed
 * in its old file, that one and the new one could import each other.
 */
export function placeOwnCode({
  newBlocks,
  from,
  graph,
  findHome,
}: PlaceOwnCodeParams) {
  const getNames = ({ text }: NewBlock) => getDeclaredNames(from, text);
  const isExported = ({ text }: NewBlock) => hasExport(text);
  // Types are not there when the app runs, and only the old file can have the
  // default export of the person.
  const canMove = ({ key, text }: NewBlock) =>
    !key &&
    splitCode(from, text).blocks.every(
      ({ names, isType, exports }) =>
        names.length && !isType && !exports.includes("default"),
    );
  const own = (newBlocks.get(from) ?? []).filter(canMove);
  if (!own.length) return;

  // Which files and which other code of the person use each block.
  const filesByBlock = new Map(
    own.map((block) => [block, new Set(isExported(block) ? [from] : [])]),
  );
  const usersByBlock = new Map(
    own.map((block) => [block, new Set<NewBlock>()]),
  );
  const users = [...newBlocks].flatMap(([path, blocks]) =>
    path.endsWith(".css")
      ? []
      : blocks.flatMap((block) => {
          // The code of another file can have the same names.
          const isSource = (block.from ?? path) === from;
          return isSource && !block.isCopy ? { path, block } : [];
        }),
  );
  if (users.every(({ path }) => path === from)) return;
  // What stays in the old file imports our code that moved out of it.
  const oldImports = new Map(graph.get(from));
  for (const { path, block } of users) {
    const words = getUsedNames(block.text);
    for (const item of own) {
      if (item === block) continue;
      if (!getNames(item).some((name) => words.has(name))) continue;
      if (own.includes(block)) {
        usersByBlock.get(item)?.add(block);
      } else {
        filesByBlock.get(item)?.add(path);
      }
    }
  }
  const findFiles = (block: NewBlock) => {
    const files = new Set<string>();
    const found = new Set([block]);
    // The loop also visits what it adds.
    for (const item of found) {
      const itemFiles = filesByBlock.get(item) ?? [];
      const itemUsers = usersByBlock.get(item) ?? [];
      for (const path of itemFiles) {
        files.add(path);
      }
      for (const user of itemUsers) {
        found.add(user);
      }
      // Nothing uses it, so it stays where it is.
      if (![...itemFiles, ...itemUsers].length) {
        files.add(from);
      }
    }
    return files.size ? files : new Set([from]);
  };
  const findImports = ({ text }: NewBlock) =>
    [...getUsedNames(text)].flatMap((name) => findHome(name, from) ?? []);
  for (const { path, block } of users) {
    const isOwn = own.includes(block);
    if (isOwn ? !findFiles(block).has(from) : path !== from) continue;
    for (const target of findImports(block)) {
      if (target !== from) {
        oldImports.set(target, []);
      }
    }
  }
  const fullGraph: ImportGraph = new Map(graph).set(from, oldImports);

  const order = new Set([from, ...newBlocks.keys()]);
  const findPlace = (block: NewBlock) => {
    const files = findFiles(block);
    const imports = findImports(block);
    return [...order].find(
      (path) =>
        files.has(path) &&
        [...files].every(
          (file) => file === path || !isImporting(fullGraph, path, file),
        ) &&
        imports.every(
          (file) => file === path || !isImporting(fullGraph, file, path),
        ),
    );
  };
  // From the last one, so that each one is there before what uses it.
  for (const block of own.toReversed()) {
    const place = findPlace(block);
    if (!place || place === from) continue;
    const names = getNames(block);
    const blocks = newBlocks.get(place) ?? [];
    const userIndex = blocks.findIndex(
      (user) =>
        user.from === from &&
        names.some((name) => getUsedNames(user.text).has(name)),
    );
    let index = userIndex < 0 ? blocks.length : userIndex;
    // The ones that came after it in the old file still do.
    while (own.indexOf(blocks[index - 1] ?? block) > own.indexOf(block)) {
      index -= 1;
    }
    newBlocks.set(place, blocks.toSpliced(index, 0, block));
    const rest = newBlocks.get(from)?.filter((item) => item !== block);
    newBlocks.set(from, rest ?? []);
  }
}
