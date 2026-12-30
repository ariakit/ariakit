// Cuts a file of ours into its imports and its top-level statements, also after
// a person edited it.
import CssSyntaxError from "postcss/lib/css-syntax-error";
import * as babel from "prettier/plugins/babel";
import { parseCss } from "./compose/parse-css.ts";

export interface ImportedName {
  /** Such as `./control.ts` or `react`. */
  from: string;
  /** `default`, `*`, or the name in the other file. */
  imported: string;
  /** The name in this file. */
  local: string;
  type: boolean;
  /** What follows the path, such as `with { type: "json" }`. */
  end?: string;
}

export interface ImportStatement {
  from: string;
  names: ImportedName[];
  /** Whether the whole statement is only for types. */
  type: boolean;
  /** The comments above it. */
  comment: string;
  /** What follows the path, such as `with { type: "json" }`. */
  end: string;
}

export interface CodeBlock {
  /**
   * The name that the statement declares, such as `button`, or the start of a
   * CSS rule, such as `@utility ui-button`. No two blocks of a file have the
   * same one.
   */
  id: string;
  /** With the comments above it. */
  text: string;
  /** All names that it declares. */
  names: string[];
  /** Whether it declares only a type. */
  isType?: boolean;
  /** The names that other files can import, with `*` for all of a module. */
  exports: string[];
  /** Only for an import. */
  import?: ImportStatement;
  /** Only for a statement such as `export { button } from "./button.tsx";`. */
  reexport?: ImportStatement;
}

export interface SplitCode {
  /** What comes before the first statement, with all imports. */
  head: CodeBlock[];
  blocks: CodeBlock[];
}

/** The code of a person that nobody can read, such as in the middle of work. */
export class CodeError extends Error {
  readonly path: string;
  constructor(path: string, line?: number) {
    const place = line ? ` in line ${line}` : "";
    super(
      `${path} has a syntax error${place}, so nobody can tell your code from ours. Correct it first.`,
    );
    this.path = path;
  }
}

// The parts of a syntax tree of Babel that this file reads. Each other property
// is one of these too, or nothing that we need.
export interface Node {
  type: string;
  start: number;
  end: number;
  name?: string;
  value?: unknown;
  exportKind?: string;
  importKind?: string | null;
  id?: Node | null;
  declaration?: Node | null;
  declarations?: Node[];
  specifiers?: Node[];
  source?: Node | null;
  local?: Node;
  imported?: Node;
  exported?: Node;
  properties?: Node[];
  elements?: (Node | null)[];
  argument?: Node;
  left?: Node;
  init?: Node | null;
  body?: Node | Node[];
  params?: Node[];
  parameters?: Node[];
  param?: Node | null;
  cases?: Node[];
  consequent?: Node | Node[] | null;
  expression?: Node;
  callee?: Node;
  arguments?: Node[];
}

interface Statement extends CodeBlock {
  isHead: boolean;
}

interface ParsedCode {
  statements: Node[];
  comments: Node[];
}

export function parseFile(path: string, text: string): ParsedCode {
  const parser = babel.parsers["babel-ts"];
  if (!parser) throw new Error("Prettier has no parser for TypeScript");
  try {
    // The type of the options is the one of the whole formatter.
    const options = { filepath: path } as Parameters<typeof parser.parse>[1];
    const {
      program,
      comments,
    }: { program: { directives: Node[]; body: Node[] }; comments: Node[] } =
      parser.parse(text, options);
    return { statements: [...program.directives, ...program.body], comments };
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const [, line] = /\((\d+):\d+\)/.exec(error.message) ?? [];
    throw new CodeError(path, line ? Number(line) : undefined);
  }
}

function parseStatements(path: string, text: string) {
  return parseFile(path, text).statements;
}

/** The name of an identifier, or the text of a name in quotes. */
function getName(node?: Node | null) {
  return node?.name ?? (typeof node?.value === "string" ? node.value : "");
}

/** The names of a declaration, also of one such as `const { a, b } = c`. */
function getPatternNames(node?: Node | null): string[] {
  if (!node) return [];
  if (node.type === "Identifier") return node.name ? [node.name] : [];
  if (node.type === "ObjectPattern") {
    return (node.properties ?? []).flatMap((property) =>
      getPatternNames(
        property.type === "RestElement"
          ? property
          : (property.value as Node | undefined),
      ),
    );
  }
  return [node.argument, node.left, ...(node.elements ?? [])].flatMap(
    getPatternNames,
  );
}

function getDeclaredNames(node: Node): string[] {
  if (node.type.startsWith("Export")) {
    return node.declaration ? getDeclaredNames(node.declaration) : [];
  }
  if (node.declarations) {
    return node.declarations.flatMap(({ id }) => getPatternNames(id));
  }
  return getPatternNames(node.id);
}

function getImport(node: Node, text: string, comment: string) {
  const { source } = node;
  if (node.type !== "ImportDeclaration" || !source) return;
  const from = getName(source);
  const end = text.slice(source.end, node.end).replace(/;?\s*$/, "");
  const isType = node.importKind === "type";
  const names = (node.specifiers ?? []).map((specifier): ImportedName => {
    const imported =
      specifier.type === "ImportDefaultSpecifier"
        ? "default"
        : specifier.type === "ImportNamespaceSpecifier"
          ? "*"
          : getName(specifier.imported);
    const type = isType || specifier.importKind === "type";
    const local = getName(specifier.local);
    return { from, imported, local, type, ...(end && { end }) };
  });
  return { from, names, type: isType, comment, end };
}

function getReexport(node: Node, comment: string) {
  const { type, source, specifiers = [], exportKind } = node;
  if (!/^Export(?:Named|All)Declaration$/.test(type) || !source) return;
  const from = getName(source);
  if (type === "ExportAllDeclaration") {
    const isType = exportKind === "type";
    const all = { from, imported: "*", local: "*", type: isType };
    return { from, names: [all], type: isType, comment, end: "" };
  }
  const names = specifiers.map((specifier): ImportedName => {
    const type = [node, specifier].some(
      ({ exportKind }) => exportKind === "type",
    );
    const imported = getName(specifier.local);
    return { from, imported, local: getName(specifier.exported), type };
  });
  return { from, names, type: exportKind === "type", comment, end: "" };
}

function getExportedNames(node: Node) {
  if (node.type === "ExportAllDeclaration") return ["*"];
  if (node.type === "ExportDefaultDeclaration") return ["default"];
  if (node.type !== "ExportNamedDeclaration") return [];
  const listed = node.specifiers?.map(({ exported }) => getName(exported));
  return [...getDeclaredNames(node), ...(listed ?? [])];
}

function getCodeStatements(path: string, text: string) {
  const statements: Statement[] = [];
  let position = 0;
  for (const node of parseStatements(path, text)) {
    // A comment at the end of the line belongs to the statement before it.
    const [rest = ""] =
      /^(?:[ \t]*\/\/.*|(?:[ \t]*\/\*(?:(?!\*\/).)*\*\/)+[ \t]*(?=\n|$))?/.exec(
        text.slice(node.end),
      ) ?? [];
    const end = node.end + rest.length;
    const comment = text.slice(position, node.start).trimStart();
    const code = text.slice(node.start, end).trimEnd();
    position = end;
    const names = getDeclaredNames(node);
    const [name] = names;
    const isHead = /^(?:Import|Directive)/.test(node.type);
    const source = node.type.startsWith("Export") && getName(node.source);
    const [firstLine = ""] = code.split("\n");
    const id = name ?? (source ? `export from ${source}` : firstLine);
    statements.push({
      id,
      text: comment + code,
      names,
      isType: isTypeNode(node.declaration ?? node),
      exports: getExportedNames(node),
      import: getImport(node, text, comment),
      reexport: getReexport(node, comment),
      isHead,
    });
  }
  return { statements, rest: text.slice(position).trim() };
}

function parseStylesheet(path: string, text: string) {
  try {
    return parseCss(text);
  } catch (error) {
    if (!(error instanceof CssSyntaxError)) throw error;
    throw new CodeError(path, error.line);
  }
}

function getCssStatements(path: string, text: string) {
  const { statements, rest } = parseStylesheet(path, text);
  return {
    statements: statements.map(({ node, comment, text }): Statement => {
      const name = node.type === "atrule" ? node.name : "";
      const id =
        node.type === "atrule"
          ? `@${name} ${node.params}`
          : node.type === "rule"
            ? node.selector
            : text;
      return {
        id: id.trim().replace(/\s+/g, " "),
        text: comment + text,
        names: [],
        exports: [],
        isHead: ["import", "source", "charset"].includes(name),
      };
    }),
    rest,
  };
}

const cache = new Map<string, SplitCode>();

/**
 * All blocks together, with one empty line between them, are the file. Throws a
 * `CodeError` for code with a syntax error.
 */
export function splitCode(path: string, text: string): SplitCode {
  const isCode = /\.[jt]sx?$/.test(path);
  const cacheKey = `${isCode}\n${text}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const { statements, rest } = isCode
    ? getCodeStatements(path, text)
    : getCssStatements(path, text);
  const head: CodeBlock[] = [];
  const blocks: CodeBlock[] = [];
  const counts = new Map<string, number>();
  for (const { isHead, ...block } of statements) {
    if (isHead) {
      head.push(block);
      continue;
    }
    const { id } = block;
    const previous = blocks.at(-1);
    // The overloads of a function are one block, and so are a type and a value
    // with one name.
    if (block.names.length && previous?.id === id) {
      previous.text += `\n${block.text}`;
      previous.isType &&= block.isType;
      previous.names = [...new Set([...previous.names, ...block.names])];
      previous.exports = [...new Set([...previous.exports, ...block.exports])];
      continue;
    }
    const count = (counts.get(id) ?? 0) + 1;
    counts.set(id, count);
    blocks.push({ ...block, id: count > 1 ? `${id} #${count}` : id });
  }
  if (rest) {
    blocks.push({ id: "the last comment", text: rest, names: [], exports: [] });
  }
  // The same text comes many times during one command, and the MCP server runs
  // for a long time.
  if (cache.size > 1000) {
    cache.clear();
  }
  const result = { head, blocks };
  cache.set(cacheKey, result);
  return result;
}

/** The same, or nothing for code with a syntax error. */
export function trySplitCode(path: string, text: string) {
  try {
    return splitCode(path, text);
  } catch (error) {
    if (error instanceof CodeError) return;
    throw error;
  }
}

/** Parses code without a path, such as one statement of a file. */
function parseCode(code: string) {
  try {
    return parseStatements("code.tsx", code);
  } catch {
    // Such as `<T>(value: T) => value`, which looks like a tag there.
    return parseStatements("code.ts", code);
  }
}

/**
 * Whether other files can import something from a statement. A comment above it
 * can have old code with an export too, so only a parser knows.
 */
export function hasExport(code: string) {
  if (!/\bexport\b/.test(code)) return false;
  try {
    return parseCode(code).some(({ type }) => type.startsWith("Export"));
  } catch (error) {
    // Such as a stylesheet with this word in a comment.
    if (error instanceof CodeError) return false;
    throw error;
  }
}

/**
 * Changes the start of each declaration, such as all overloads of a function.
 */
function changeDeclarations(
  code: string,
  change: (node: Node, text: string) => string,
) {
  return parseCode(code).reduceRight(
    (result, node) =>
      result.slice(0, node.start) + change(node, result.slice(node.start)),
    code,
  );
}

/** Leaves a default export and a list of names as they are. */
export function removeExport(code: string) {
  if (!hasExport(code)) return code;
  return changeDeclarations(code, ({ type, declaration }, text) =>
    type === "ExportNamedDeclaration" && declaration
      ? text.replace(/^export\s+/, "")
      : text,
  );
}

export function addExport(code: string) {
  return changeDeclarations(code, ({ type }, text) =>
    /Declaration$|^TSDeclareFunction$/.test(type) && !type.startsWith("Export")
      ? `export ${text}`
      : text,
  );
}

/** Exports a name that other files import, also when it is the default. */
export function addNamedExport(code: string, name: string) {
  const isDefault = parseCode(code).some(
    ({ type }) => type === "ExportDefaultDeclaration",
  );
  return isDefault ? `${code}\n\nexport { ${name} };` : addExport(code);
}

// The names in these places are not the ones of a variable.
const nameKeys: Record<string, string[]> = {
  MemberExpression: ["property"],
  OptionalMemberExpression: ["property"],
  JSXMemberExpression: ["property"],
  JSXAttribute: ["name"],
  JSXNamespacedName: ["name", "namespace"],
  ObjectProperty: ["key"],
  ObjectMethod: ["key"],
  ClassProperty: ["key"],
  ClassMethod: ["key"],
  TSPropertySignature: ["key"],
  TSMethodSignature: ["key"],
  TSQualifiedName: ["right"],
  TSNamedTupleMember: ["label"],
  LabeledStatement: ["label"],
  BreakStatement: ["label"],
  ContinueStatement: ["label"],
  ExportSpecifier: ["exported"],
};

export function isNode(value: unknown): value is Node {
  return !!value && typeof value === "object" && "type" in value;
}

function getNodes(value: unknown): Node[] {
  return (Array.isArray(value) ? value : [value]).filter(isNode);
}

/** Whether a code has elements, which a file with the ending `.ts` cannot. */
export function hasJsx(code: string) {
  const isJsx = (node: Node): boolean =>
    /^JSX(?:Element|Fragment)$/.test(node.type) ||
    Object.values(node).flatMap(getNodes).some(isJsx);
  return parseCode(code).some(isJsx);
}

/** The path of each import in a code, also of a call or of a type. */
export function getImportPaths(code: string) {
  const getPath = (source?: Node | null) => {
    if (!source || !/^(?:String|Template)Literal$/.test(source.type)) return;
    // Vite has options after the path, such as `./button.tsx?raw`.
    return code.slice(source.start + 1, source.end - 1).split("?")[0];
  };
  const find = (node: Node): string[] => {
    const isRequire = node.callee?.name === "require";
    const path = getPath(isRequire ? node.arguments?.[0] : node.source);
    const others = Object.values(node).flatMap(getNodes).flatMap(find);
    return path ? [path, ...others] : others;
  };
  return parseCode(code).flatMap(find);
}

function isTypeNode({ type }: Node) {
  return /^TS(?:TypeAlias|Interface)Declaration$/.test(type);
}

/** The names that a node declares for the code inside of it. */
function getScopeNames(node: Node): string[] {
  const { type, params, parameters, param, body, cases, init, left } = node;
  const patterns = [params, parameters, param].flatMap(getNodes);
  const statements = [
    ...(type === "BlockStatement" ? getNodes(body) : []),
    ...getNodes(cases).flatMap(({ consequent }) => getNodes(consequent)),
    ...(type.startsWith("For") ? [init, left].flatMap(getNodes) : []),
  ];
  return [
    ...patterns.flatMap(getPatternNames),
    // A type hides no value, and with a name too many, nothing gets lost.
    ...statements.filter((node) => !isTypeNode(node)).flatMap(getDeclaredNames),
  ];
}

function addUsedNames(names: Set<string>, node: Node, scope: Set<string>) {
  const { type, name, source } = node;
  // `export { button } from "./button.tsx";` uses no name of its file.
  if (type.startsWith("Export") && source) return;
  if (/^(?:JSX)?Identifier$/.test(type) && name && !scope.has(name)) {
    names.add(name);
  }
  const innerNames = getScopeNames(node);
  const innerScope = innerNames.length
    ? new Set([...scope, ...innerNames])
    : scope;
  const isComputed = "computed" in node && node.computed === true;
  const ignoredKeys = isComputed ? [] : (nameKeys[type] ?? []);
  for (const [key, value] of Object.entries(node)) {
    if (ignoredKeys.includes(key) || /comments$/i.test(key)) continue;
    for (const child of getNodes(value)) {
      // Such as `<button>`, which is no variable.
      const isTag = /^JSX(?:Opening|Closing)Element$/.test(type);
      if (isTag && /^[a-z]/.test(child.name ?? "")) continue;
      // `switch (value)` is outside of its cases.
      addUsedNames(names, child, key === "discriminant" ? scope : innerScope);
    }
  }
}

const namesCache = new Map<string, Set<string>>();

/**
 * The names of a file that a code uses or declares, without the ones of its
 * properties and of the variables inside of its functions.
 */
export function getUsedNames(code: string) {
  const cached = namesCache.get(code);
  if (cached) return cached;
  const names = new Set<string>();
  for (const node of parseCode(code)) {
    addUsedNames(names, node, new Set());
  }
  if (namesCache.size > 1000) {
    namesCache.clear();
  }
  namesCache.set(code, names);
  return names;
}
