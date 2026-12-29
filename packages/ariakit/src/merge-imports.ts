// Brings the imports of a person into a file of ours that gets other imports.
import type {
  CodeBlock,
  ImportedName,
  ImportStatement,
  SplitCode,
} from "./split-code.ts";
import { getUsedNames } from "./split-code.ts";

/** The names that the imports of a file bring. */
export function getImportedNames(head: CodeBlock[]) {
  return head.flatMap((block) => block.import?.names ?? []);
}

/** The same, and the names that a file only exports from other ones. */
export function getLinkedNames({ head, blocks }: SplitCode) {
  const exported = blocks.flatMap(({ reexport }) => reexport?.names ?? []);
  return [...getImportedNames(head), ...exported];
}

/** The statements that export names of other files. */
export function printReexports(names: ImportedName[]) {
  const lines = [...Map.groupBy(names, ({ from }) => from)].flatMap(
    ([from, group]) =>
      [false, true].flatMap((isType) => {
        const items = group
          .filter(({ type }) => type === isType)
          .map(({ imported, local }) =>
            imported === local ? local : `${imported} as ${local}`,
          );
        const start = `export ${isType ? "type " : ""}`;
        return items.length
          ? `${start}{ ${items.join(", ")} } from "${from}";`
          : [];
      }),
  );
  return lines.join("\n");
}

function isSameName(a: ImportedName, b: ImportedName) {
  return a.local === b.local && a.from === b.from && a.imported === b.imported;
}

interface PrintParams {
  from: string;
  names: ImportedName[];
  /** A line with the quotes and the end that the file has. */
  sample: string;
  /** The statement that the names had before. */
  before?: ImportStatement;
}

function printImports({ from, names, sample, before }: PrintParams) {
  const quote = sample.includes("'") ? "'" : '"';
  const end = sample.trimEnd().endsWith(";") || !sample ? ";" : "";
  // A name can come from another file, together with its import.
  const attributes = before?.end || names.find(({ end }) => end)?.end || "";
  const source = `from ${quote}${from}${quote}${attributes}${end}`;
  const lines = names
    .filter(({ imported }) => imported === "*")
    .map(
      ({ local, type }) =>
        `import ${type ? "type " : ""}* as ${local} ${source}`,
    );
  for (const isType of [false, true]) {
    const group = names.filter(
      ({ imported, type }) => imported !== "*" && type === isType,
    );
    const main = group.find(({ imported }) => imported === "default");
    const others = group
      .filter((name) => name !== main)
      .map(({ imported, local }) =>
        imported === local ? local : `${imported} as ${local}`,
      );
    const start = `import ${isType ? "type " : ""}`;
    if (main && (isType || !others.length)) {
      lines.push(`${start}${main.local} ${source}`);
    }
    if (!others.length) continue;
    const first = main && !isType ? `${main.local}, ` : "";
    lines.push(`${start}${first}{ ${others.join(", ")} } ${source}`);
  }
  const [line, ...rest] = lines;
  return line ? [`${before?.comment ?? ""}${line}`, ...rest] : [];
}

/**
 * Takes the comment above the first import off it when the person wrote it. It
 * is about the whole file, such as `// @ts-nocheck`, and not only about an
 * import that can go away.
 */
function takeTopComment(mine: CodeBlock[], base: CodeBlock[]) {
  const first = mine.find((block) => block.import);
  const { comment = "", from = "" } = first?.import ?? {};
  const isOurs = base.some((block) => block.import?.comment === comment);
  const isAboutNextLine = /@ts-(?:expect-error|ignore)|-next-line/.test(
    comment,
  );
  if (!comment || isOurs || isAboutNextLine) return { topComment: "", mine };
  const blocks = mine.map((block): CodeBlock => {
    if (block !== first || !block.import) return block;
    const text = block.text.slice(comment.length);
    return { ...block, text, import: { ...block.import, comment: "" } };
  });
  return { topComment: comment.trim(), firstFrom: from, mine: blocks };
}

export interface MergeHeadParams {
  /** Our text that the file of the person is from. */
  base: CodeBlock[];
  mine: CodeBlock[];
  next: CodeBlock[];
  /** The code below the imports, as the file gets it. */
  body: string;
  /** The names of ours for which the person has something else now. */
  replacedNames?: Set<string>;
  /** The same code, as the person has it. */
  mineBody?: string;
  /** Names of other files that the code of the person needs now. */
  needed?: ImportedName[];
  /**
   * Where a name of `mine` is now. Undefined when this file declares it, or
   * when nothing has it any more.
   */
  findName?: (name: ImportedName) => ImportedName | undefined;
  /** Whether a name comes from one of our files, also by another path. */
  isOurs?: (name: ImportedName) => boolean;
}

/**
 * Returns our new imports with the changes that the person made. A name that
 * the code does not use any more goes away, and one that it still uses stays.
 */
export function mergeHead({
  base,
  mine: mineHead,
  next,
  body,
  replacedNames = new Set(),
  mineBody = "",
  needed = [],
  findName = (name) => name,
  isOurs = () => false,
}: MergeHeadParams) {
  const { topComment, firstFrom, mine } = takeTopComment(mineHead, base);
  const baseNames = getImportedNames(base);
  const allMineNames = getImportedNames(mine);
  const mineNames = allMineNames.flatMap((name) => findName(name) ?? []);
  // The person can take a name from another module, such as from their own
  // wrapper of a package.
  const changedNames = allMineNames.filter((name) => {
    const before = baseNames.find(({ local }) => local === name.local);
    return before && !isSameName(name, before) && !isOurs(name);
  });
  const nextNames = [
    ...changedNames,
    ...getImportedNames(next).filter(
      ({ local }) =>
        !replacedNames.has(local) &&
        !changedNames.some((name) => name.local === local),
    ),
  ];
  const words = getUsedNames(body);
  const has = (names: ImportedName[], name: ImportedName) =>
    names.some((other) => isSameName(name, other));
  const names = nextNames
    .filter(({ local }) => words.has(local))
    .map((name) => ({ ...name }));
  // Our code can need only the type of a name that the person uses as a value.
  const isNewValue = (name: ImportedName) =>
    !name.type &&
    !baseNames.some((other) => other.local === name.local && !other.type);
  for (const name of [...mineNames, ...needed]) {
    if (!words.has(name.local)) continue;
    const taken = names.find(({ local }) => local === name.local);
    if (!taken) {
      names.push({ ...name });
    } else if (taken.imported === name.imported) {
      const isValue = needed.includes(name) ? !name.type : isNewValue(name);
      taken.type &&= !isValue;
    }
  }
  // The person can keep an import that no code uses. One that lost its last use
  // just now went to another file with that code.
  const mineWords = getUsedNames(mineBody);
  for (const name of mineNames) {
    if (has(baseNames, name) || has(names, name)) continue;
    if (mineWords.has(name.local)) continue;
    if (names.some(({ local }) => local === name.local)) continue;
    names.push(name);
  }

  // The ones without names follow below all others.
  const getStatements = (head: CodeBlock[]) =>
    head.flatMap(({ text, import: statement }) =>
      statement?.names.length ? { ...statement, text } : [],
    );
  const statements = getStatements(next);
  const mineStatements = getStatements(mine);
  const sample = [...next, ...mine].find((block) => block.import)?.text ?? "";
  const froms = new Set([
    // The comment stays above the same import.
    ...(firstFrom ? [firstFrom] : []),
    ...getImportedNames(next).map(({ from }) => from),
    ...names.map(({ from }) => from),
  ]);
  const lines = [...froms].flatMap((from) => {
    const group = names.filter((name) => name.from === from);
    const before =
      mineStatements.find((statement) => statement.from === from) ??
      statements.find((statement) => statement.from === from);
    // The text stays as it is when it has the same names.
    for (const source of [mineStatements, statements]) {
      const own = source.filter((statement) => statement.from === from);
      const ownNames = own.flatMap((statement) => statement.names);
      const isSame =
        ownNames.length === group.length &&
        ownNames.every((name) =>
          group.some(
            (other) => isSameName(name, other) && name.type === other.type,
          ),
        );
      // Our text does not have the comment of the person.
      const isPlain =
        source === mineStatements || !(before?.comment || before?.end);
      if (own.length && isSame && isPlain) return own.map(({ text }) => text);
    }
    return printImports({ from, names: group, sample, before });
  });

  const isPlain = (block: CodeBlock) => !block.import?.names.length;
  const baseTexts = new Set(base.map(({ text }) => text));
  const mineTexts = new Set(mine.map(({ text }) => text));
  // Such as `"use client"`, or an import of a stylesheet, without the ones that
  // the person deleted.
  const nextPlain = next
    .filter(isPlain)
    .map(({ text }) => text)
    .filter((text) => mineTexts.has(text) || !baseTexts.has(text));
  const minePlain = mine
    .filter(isPlain)
    .map(({ text }) => text)
    .filter((text) => !baseTexts.has(text) && !nextPlain.includes(text));
  const plain = [...nextPlain, ...minePlain];
  const isImport = (text: string) => /^import\b/m.test(text);
  const directives = plain.filter((text) => !isImport(text));
  const effects = plain.filter(isImport);
  const imports = [topComment, ...lines, ...effects].filter(Boolean);
  return [directives.join("\n"), imports.join("\n")]
    .filter(Boolean)
    .join("\n\n");
}
