// Merges a chain of style recipes into one, with the rules that Clava has for
// `extend`. When it cannot prove that the result is the same, it names the
// style recipe that must stay apart, and nothing is guessed.
import type {
  Code,
  Condition,
  DefaultMember,
  MapEntry,
  Part,
  Recipe,
  Statement,
  Unit,
  Value,
  VariantCheck,
  VariantMember,
} from "./model.ts";

/** A style recipe that cannot merge into the ones that extend it. */
export class UnsafeMerge extends Error {
  readonly recipe: string;
  constructor(recipe: string, message: string) {
    super(message);
    this.recipe = recipe;
  }
}

/** Joins texts, and keeps the places of the names. */
export class CodeWriter {
  text = "";
  names: Code["names"] = [];

  add(...codes: Array<string | Code>) {
    for (const code of codes) {
      if (typeof code !== "string") {
        const { length } = this.text;
        for (const name of code.names) {
          this.names.push({
            ...name,
            start: name.start + length,
            end: name.end + length,
          });
        }
      }
      this.text += typeof code === "string" ? code : code.text;
    }
    return this;
  }

  addName(text: string, target: string) {
    const start = this.text.length;
    this.names.push({ start, end: start + text.length, target });
    this.text += text;
    return this;
  }

  addComment(comment: string) {
    if (comment) {
      this.text += `${comment}\n`;
    }
    return this;
  }

  get code(): Code {
    return { text: this.text, names: this.names };
  }
}

// ---------------------------------------------------------------------------
// Computed defaults, as trees of tests

type Tree =
  | { type: "leaf"; value: Value; comment: string }
  | {
      type: "if";
      condition: Condition;
      comment: string;
      yes: Tree;
      no: Tree;
    };

const undefinedValue: Value = { type: "literal", text: "undefined" };

function returnsAlways(statements: Statement[]): boolean {
  const last = statements.at(-1);
  return last?.type === "return";
}

function toTree(statements: Statement[], recipe: string): Tree {
  const [statement, ...rest] = statements;
  if (!statement) return { type: "leaf", value: undefinedValue, comment: "" };
  if (statement.type === "return") {
    const { value = undefinedValue, comment } = statement;
    return { type: "leaf", value, comment };
  }
  if (statement.type === "code") {
    throw new UnsafeMerge(recipe, "a default has code that is no test");
  }
  const { condition, comment, body } = statement;
  const next = returnsAlways(body) ? body : [...body, ...rest];
  return {
    type: "if",
    condition,
    comment,
    yes: toTree(next, recipe),
    no: toTree(rest, recipe),
  };
}

function isSameValue(a: Value, b: Value) {
  if (a.type === "pass") return b.type === "pass";
  if (a.type === "literal") return b.type === "literal" && a.text === b.text;
  if (a.type !== b.type) return false;
  return "code" in b && a.code.text === b.code.text;
}

function isSameTree(a: Tree, b: Tree): boolean {
  if (a.type === "leaf") {
    return b.type === "leaf" && isSameValue(a.value, b.value);
  }
  if (b.type === "leaf") return false;
  if (a.condition.yes.text !== b.condition.yes.text) return false;
  return isSameTree(a.yes, b.yes) && isSameTree(a.no, b.no);
}

function countLeaves(tree: Tree): number {
  if (tree.type === "leaf") return 1;
  return countLeaves(tree.yes) + countLeaves(tree.no);
}

function countPasses(tree: Tree): number {
  if (tree.type === "leaf") return tree.value.type === "pass" ? 1 : 0;
  return countPasses(tree.yes) + countPasses(tree.no);
}

function joinComments(...comments: string[]) {
  return [...new Set(comments.filter(Boolean))].join("\n");
}

/** Puts brackets around a code with this operator. The formatter knows best. */
function wrapOperators(code: Code, operators: RegExp) {
  if (!operators.test(code.text)) return code;
  return new CodeWriter().add("(", code, ")").code;
}

function andCode(a: Code, b: Code): Code {
  const operators = /\|\||\?/;
  return new CodeWriter().add(
    wrapOperators(a, operators),
    " && ",
    wrapOperators(b, operators),
  ).code;
}

function orCode(a: Code, b: Code): Code {
  const operators = /\?/;
  return new CodeWriter().add(
    wrapOperators(a, operators),
    " || ",
    wrapOperators(b, operators),
  ).code;
}

/** `if (a) return x; if (b) return x; …` becomes one test of both. */
function joinTests(tree: Tree): Tree {
  if (tree.type === "leaf") return tree;
  const yes = joinTests(tree.yes);
  const no = joinTests(tree.no);
  if (isSameTree(yes, no)) return no;
  if (no.type === "if" && isSameTree(yes, no.yes)) {
    const condition: Condition = {
      yes: orCode(tree.condition.yes, no.condition.yes),
      no: andCode(tree.condition.no, no.condition.no),
      key: `${tree.condition.yes.text} || ${no.condition.yes.text}`,
      positive: true,
    };
    const comment = joinComments(tree.comment, no.comment);
    return { type: "if", condition, comment, yes, no: no.no };
  }
  return { ...tree, yes, no };
}

/** Removes the tests whose result is known from a test around them. */
function prune(tree: Tree, known = new Map<string, boolean>()): Tree {
  if (tree.type === "leaf") return tree;
  const { key, positive } = tree.condition;
  const value = known.get(key);
  if (value !== undefined) {
    return prune(value === positive ? tree.yes : tree.no, known);
  }
  const yes = prune(tree.yes, new Map(known).set(key, positive));
  const no = prune(tree.no, new Map(known).set(key, !positive));
  if (isSameTree(yes, no)) return no;
  return { ...tree, yes, no };
}

/** Whether a value of `defaultValue` passes a test, or undefined. */
function runTest(condition: Condition, value: Value): boolean | undefined {
  const { test } = condition;
  if (!test) return;
  const getLiteral = () => {
    if (value.type === "literal") return value.text;
    return;
  };
  const isNull = () => {
    const literal = getLiteral();
    if (literal != null) return literal === "null" || literal === "undefined";
    if (value.type === "fallback" && value.literal != null) {
      const isEmpty = /^(?:null|undefined)$/.test(value.literal);
      return isEmpty ? undefined : false;
    }
    // A negation is always true or false.
    if (value.type === "expression" && value.code.text.startsWith("!")) {
      return false;
    }
    return;
  };
  if (test.operator === "null") return isNull();
  if (test.operator === "not-null") {
    const result = isNull();
    return result === undefined ? undefined : !result;
  }
  const literal = getLiteral();
  if (literal == null) return;
  const isEqual = literal === test.literal;
  return test.operator === "is" ? isEqual : !isEqual;
}

/** Whether a condition reads `defaultValue` in a way that we do not know. */
function readsDefault(condition: Condition) {
  return /\bdefaultValue\b/.test(condition.yes.text);
}

/** The tree of a default that gets this value as its `defaultValue`. */
function giveValue(tree: Tree, value: Value, recipe: string): Tree {
  if (value.type === "pass") return tree;
  if (tree.type === "if") {
    const result = runTest(tree.condition, value);
    if (result !== undefined) {
      return giveValue(result ? tree.yes : tree.no, value, recipe);
    }
    if (readsDefault(tree.condition)) {
      throw new UnsafeMerge(recipe, "a default tests a value of another one");
    }
    return {
      ...tree,
      yes: giveValue(tree.yes, value, recipe),
      no: giveValue(tree.no, value, recipe),
    };
  }
  const { value: leaf, comment } = tree;
  // The comment is about the value that it had here, not about the new one.
  if (leaf.type === "pass") return { type: "leaf", value, comment: "" };
  if (leaf.type === "literal") return tree;
  if (leaf.type === "expression") {
    if (!leaf.reads) return tree;
    throw new UnsafeMerge(recipe, "a default reads a value of another one");
  }
  // `defaultValue ?? other`
  if (value.type === "literal") {
    if (value.text !== "undefined" && value.text !== "null") {
      return { type: "leaf", value, comment: "" };
    }
    if (leaf.literal != null) {
      const text = leaf.literal;
      return { type: "leaf", value: { type: "literal", text }, comment };
    }
    const { code } = leaf;
    return {
      type: "leaf",
      value: { type: "expression", code, reads: false },
      comment,
    };
  }
  if (value.type === "fallback" && value.literal != null) {
    // `(defaultValue ?? null) ?? other` is `defaultValue ?? other`.
    if (/^(?:null|undefined)$/.test(value.literal)) return tree;
    return { type: "leaf", value, comment: "" };
  }
  throw new UnsafeMerge(recipe, "a default has a fallback for another one");
}

/** Puts the tree of the next style recipe where this one ends. */
function chain(tree: Tree, next: Tree, recipe: string): Tree {
  if (tree.type === "leaf") {
    const result = giveValue(next, tree.value, recipe);
    if (!tree.comment) return result;
    if (tree.value.type === "pass") return result;
    return { ...result, comment: joinComments(tree.comment, result.comment) };
  }
  return {
    ...tree,
    yes: chain(tree.yes, next, recipe),
    no: chain(tree.no, next, recipe),
  };
}

function writeValue(writer: CodeWriter, value: Value) {
  if (value.type === "pass") return writer.add("defaultValue");
  if (value.type === "literal") return writer.add(value.text);
  if (value.type === "fallback") {
    // An `||` or a `? :` next to `??` needs brackets.
    const wrap = / \|\| | && |\?/.test(value.code.text);
    writer.add("defaultValue ?? ", wrap ? "(" : "", value.code);
    return writer.add(wrap ? ")" : "");
  }
  return writer.add(value.code);
}

function writeTree(writer: CodeWriter, tree: Tree) {
  if (tree.type === "leaf") {
    writer.addComment(tree.comment).add("return ");
    writeValue(writer, tree.value).add(";\n");
    return;
  }
  const { condition, comment, yes, no } = tree;
  writer.addComment(comment);
  const isShort = (value: Tree) => value.type === "leaf" && !value.comment;
  if (yes.type === "if" && no.type === "leaf") {
    writer.add("if (", condition.no, isShort(no) ? ") " : ") {\n");
    writeTree(writer, no);
    writer.add(isShort(no) ? "" : "}\n");
    writeTree(writer, yes);
    return;
  }
  writer.add("if (", condition.yes, isShort(yes) ? ") " : ") {\n");
  writeTree(writer, yes);
  writer.add(isShort(yes) ? "" : "}\n");
  writeTree(writer, no);
}

/** Whether the text of a tree reads `variants`. */
function readsVariants(code: Code) {
  return /\bvariants\b/.test(code.text);
}

// ---------------------------------------------------------------------------
// `refine`

function writeStatements(writer: CodeWriter, statements: Statement[]) {
  for (const statement of statements) {
    writer.addComment(statement.comment);
    if (statement.type === "code") {
      writer.add(statement.code, "\n");
    } else if (statement.type === "return") {
      writer.add("return");
      if (statement.value) {
        writeValue(writer.add(" "), statement.value);
      }
      writer.add(";\n");
    } else {
      const [first] = statement.body;
      const isShort =
        statement.body.length === 1 &&
        first?.type === "return" &&
        !first.comment;
      writer.add("if (", statement.condition.yes, isShort ? ") " : ") {\n");
      writeStatements(writer, statement.body);
      writer.add(isShort ? "" : "}\n");
      if (!statement.otherwise) continue;
      const [only] = statement.otherwise;
      const isElseIf =
        statement.otherwise.length === 1 &&
        only?.type === "if" &&
        !only.comment;
      writer.add(isElseIf ? " else " : " else {\n");
      writeStatements(writer, statement.otherwise);
      writer.add(isElseIf ? "" : "}\n");
    }
  }
}

function hasReturn(statements: Statement[]): boolean {
  return statements.some((statement) => {
    if (statement.type === "return") return true;
    if (statement.type !== "if") return false;
    return hasReturn(statement.body) || hasReturn(statement.otherwise ?? []);
  });
}

/**
 * Turns `if (!a) return; rest` into `if (a) { rest }`, so that the code of the
 * next style recipe can follow.
 */
function removeReturns(statements: Statement[], recipe: string): Statement[] {
  const result: Statement[] = [];
  for (const [index, statement] of statements.entries()) {
    if (statement.type === "code") {
      if (statement.opaque) {
        throw new UnsafeMerge(
          recipe,
          "its refine returns from a loop or a switch",
        );
      }
      result.push(statement);
      continue;
    }
    if (statement.type === "return") {
      if (statement.value) {
        throw new UnsafeMerge(recipe, "its refine returns classes");
      }
      return result;
    }
    if (!hasReturn(statement.body)) {
      result.push(statement);
      continue;
    }
    if (!returnsAlways(statement.body)) {
      throw new UnsafeMerge(recipe, "its refine returns in two levels");
    }
    const { condition } = statement;
    const body = removeReturns(statement.body, recipe);
    const rest = removeReturns(statements.slice(index + 1), recipe);
    if (body.length) {
      result.push({
        ...statement,
        body,
        ...(rest.length ? { otherwise: rest } : {}),
      });
    } else if (rest.length) {
      const opposite: Condition = {
        yes: condition.no,
        no: condition.yes,
        key: condition.key,
        positive: !condition.positive,
      };
      const { comment } = statement;
      result.push(
        joinIf({ type: "if", comment, condition: opposite, body: rest }),
      );
    }
    return result;
  }
  return result;
}

/** `if (a) { if (b) { … } }` becomes `if (a && b) { … }`. */
function joinIf(statement: Statement & { type: "if" }): Statement {
  const [inner] = statement.body;
  if (statement.body.length !== 1 || inner?.type !== "if") return statement;
  if (inner.otherwise) return statement;
  const condition: Condition = {
    yes: andCode(statement.condition.yes, inner.condition.yes),
    no: orCode(statement.condition.no, inner.condition.no),
    key: `${statement.condition.yes.text} && ${inner.condition.yes.text}`,
    positive: true,
  };
  const comment = joinComments(statement.comment, inner.comment);
  return { type: "if", comment, condition, body: inner.body };
}

// ---------------------------------------------------------------------------
// Tests that have one result in the merged style recipe

/** What the merged style recipe knows about its variants. */
interface Facts {
  /** The variants that it does not have any more. */
  removed: Set<string>;
  accepts: Record<string, string[]>;
}

function runCheck(check: VariantCheck, { removed, accepts }: Facts) {
  const { variant, operator, literal = "" } = check;
  if (removed.has(variant)) {
    if (operator === "is") return literal === "undefined";
    if (operator === "is-not") return literal !== "undefined";
    return operator === "false" || operator === "null";
  }
  const values = accepts[variant];
  if (!values || literal === "undefined" || values.includes(literal)) return;
  if (operator === "is") return false;
  if (operator === "is-not") return true;
  return;
}

/** Removes the code that cannot run, such as for a variant that is gone. */
function simplify(statements: Statement[], facts: Facts): Statement[] {
  const result: Statement[] = [];
  for (const statement of statements) {
    if (statement.type !== "if") {
      result.push(statement);
      if (statement.type === "return") return result;
      continue;
    }
    const { check } = statement.condition;
    const value = check && runCheck(check, facts);
    if (value === false) continue;
    const body = simplify(statement.body, facts);
    if (value !== true) {
      if (body.length) {
        result.push({ ...statement, body });
      }
      continue;
    }
    result.push(...body);
    if (returnsAlways(body)) return result;
  }
  return result;
}

/** Fails when the code still reads what the merged style recipe has not. */
function assertFacts(text: string, facts: Facts, recipe: string) {
  for (const [, variant = "", literal] of text.matchAll(
    /\bvariants\.(\$\w+)(?: [!=]== ("[^"]*"|true|false|\d+))?/g,
  )) {
    if (facts.removed.has(variant)) {
      throw new UnsafeMerge(recipe, `its code reads ${variant}, which is gone`);
    }
    const values = facts.accepts[variant];
    if (!literal || !values || values.includes(literal)) continue;
    throw new UnsafeMerge(
      recipe,
      `its code tests a value that ${variant} has not`,
    );
  }
}

function getStatementText(statements: Statement[]): string {
  const writer = new CodeWriter();
  writeStatements(writer, statements);
  return writer.text;
}

/** The same layer without the code that cannot run in the merged one. */
function simplifyLayer(layer: Layer, own: Layer, facts: Facts): Layer {
  if (layer.apart || layer === own) return layer;
  const { recipe, key } = layer;
  const refine = recipe.refine && simplify(recipe.refine, facts);
  if (refine) {
    assertFacts(getStatementText(refine), facts, key);
  }
  const defaults = recipe.defaults.map((member) => {
    if (!member.body || facts.removed.has(member.key)) return member;
    const body = simplify(member.body, facts);
    const text = getStatementText(body);
    assertFacts(text, facts, key);
    // The code as it is in the source, when nothing goes away.
    if (text === getStatementText(member.body)) return member;
    return { ...member, body, isChanged: true };
  });
  return {
    ...layer,
    recipe: {
      ...recipe,
      defaults,
      refine: refine?.length ? refine : undefined,
    },
  };
}

// ---------------------------------------------------------------------------
// The chain

/** A style recipe of a chain, in the order in which Clava applies them. */
export interface Layer {
  key: string;
  recipe: Recipe;
  /** Whether it stays a style recipe of its own, which the result extends. */
  apart: boolean;
}

export interface FlatRecipe {
  /** The style recipes that it extends. */
  extends: string[];
  classes: Part[];
  style?: Code;
  variants: Array<{ key: string; code: Code }>;
  defaults: Array<{ key: string; code: Code }>;
  refine?: Code;
}

interface Definition {
  layer: Layer;
  member: VariantMember;
  /** The spread that it comes from. */
  spread?: VariantMember;
}

/** The members of the variants, with the ones of a spread. */
function getDefinitions(
  layer: Layer,
  getUnit: (key: string) => Unit,
): Definition[] {
  return layer.recipe.variants.flatMap((member) => {
    if (member.shape !== "spread") return [{ layer, member }];
    const members = getUnit(member.key).members ?? [];
    // A later member of the same object replaces the one of a spread.
    const own = layer.recipe.variants.filter(({ shape }) => shape !== "spread");
    return members
      .filter(({ key }) => !own.some((other) => other.key === key))
      .map((item) => ({ layer, member: item, spread: member }));
  });
}

/** The definitions that still apply at the end of a chain. */
function reduceDefinitions(definitions: Definition[]) {
  let active: Definition[] = [];
  for (const definition of definitions) {
    const { shape } = definition.member;
    if (shape === "null") {
      active = [];
    } else if (shape === "function") {
      active = [definition];
    } else if (active.some(({ member }) => member.shape === "function")) {
      active = [definition];
    } else {
      active.push(definition);
    }
  }
  return active;
}

function isSameList<T>(a: T[], b: T[]) {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

function quoteKey(key: string) {
  return /^(?:[A-Za-z_$][\w$]*|\d+)$/.test(key) ? key : JSON.stringify(key);
}

function writeParts(writer: CodeWriter, parts: Part[]) {
  const [first] = parts;
  if (parts.length === 1 && first && !first.comment) {
    writer.add(first.code);
    return;
  }
  writer.add("[\n");
  for (const { comment, code } of parts) {
    writer.addComment(comment).add(code, ",\n");
  }
  writer.add("]");
}

/** The entries of a definition. A shorthand is a map with only `true`. */
function getEntries({ member }: Definition): MapEntry[] {
  if (member.entries) return member.entries;
  return [{ key: "true", comment: "", parts: member.parts ?? [], joins: true }];
}

function isEmptyPart(part: Part) {
  return !part.comment && part.code.text === '""';
}

/** Writes the maps and shorthands of several style recipes as one. */
function writeJoinedVariant(definitions: Definition[], key: string): Code {
  const writer = new CodeWriter();
  const doc =
    definitions.map(({ member }) => member.doc).findLast(Boolean) ?? "";
  writer.addComment(doc).add(`${quoteKey(key)}: `);
  const isShorthand = definitions.every(
    ({ member }) => member.shape === "class",
  );
  if (isShorthand) {
    writeParts(
      writer,
      definitions.flatMap(({ member }) => member.parts ?? []),
    );
    return writer.code;
  }
  writer.add("{\n");
  // `$kind: segmentKindClasses` stays a spread when no other map has its keys.
  const entries = new Map<string, MapEntry & { layer: string }>();
  const keysOf = (definition: Definition) =>
    getEntries(definition).map((entry) => entry.key);
  for (const definition of definitions) {
    const { member, layer } = definition;
    const others = definitions.filter((other) => other !== definition);
    const isApart = others.every(
      (other) =>
        !keysOf(other).some((item) => keysOf(definition).includes(item)),
    );
    if (member.unit && isApart) {
      const value = member.code.names.at(-1);
      if (value) {
        const name = member.code.text.slice(value.start, value.end);
        writer.add("...").addName(name, member.unit).add(",\n");
        continue;
      }
    }
    for (const entry of getEntries(definition)) {
      const previous = entries.get(entry.key);
      if (!entry.parts) {
        entries.delete(entry.key);
        continue;
      }
      if (!previous?.parts) {
        entries.set(entry.key, { ...entry, layer: layer.key });
        continue;
      }
      if (!previous.joins || !entry.joins) {
        throw new UnsafeMerge(previous.layer, `two styles for ${key}`);
      }
      const parts = [...previous.parts, ...entry.parts].filter(
        (part) => !isEmptyPart(part),
      );
      entries.set(entry.key, {
        ...entry,
        comment: entry.comment || previous.comment,
        parts: parts.length ? parts : entry.parts,
        layer: layer.key,
      });
    }
  }
  for (const entry of entries.values()) {
    writer.addComment(entry.comment).add(`${quoteKey(entry.key)}: `);
    writeParts(writer, entry.parts ?? []);
    writer.add(",\n");
  }
  writer.add("}");
  return writer.code;
}

function hasNullEntry({ member }: Definition) {
  return !!member.entries?.some((entry) => !entry.parts);
}

function flattenVariants(
  layers: Layer[],
  own: Layer,
  getUnit: (key: string) => Unit,
) {
  const byKey = new Map<string, Definition[]>();
  for (const layer of layers) {
    for (const definition of getDefinitions(layer, getUnit)) {
      const { key } = definition.member;
      byKey.set(key, [...(byKey.get(key) ?? []), definition]);
    }
  }
  const variants: FlatRecipe["variants"] = [];
  const removed = new Set<string>();
  const spreads = new Set<VariantMember>();
  // Clava reads the map of the style recipe, so the order has no effect. The
  // keys of the base come first, as in the source.
  for (const [key, definitions] of byKey) {
    const active = reduceDefinitions(definitions);
    if (!active.length) {
      removed.add(key);
    }
    const inherited = reduceDefinitions(
      definitions.filter(({ layer }) => layer.apart),
    );
    const kept = active.filter(({ layer }) => layer.apart);
    const merged = active.filter(({ layer }) => !layer.apart);
    if (!merged.length) {
      if (isSameList(kept, inherited)) continue;
      if (kept.length) {
        throw new UnsafeMerge(
          getOther(definitions, own),
          `${key} is half inherited`,
        );
      }
      const code = definitions.findLast(
        ({ member }) => member.shape === "null",
      );
      if (!code) throw new Error(`No null for ${key}`);
      variants.push({ key, code: writeMember(code.member) });
      continue;
    }
    const [first] = merged;
    if (!first) continue;
    const isFunction = first.member.shape === "function";
    const replacesFunction = inherited.some(
      ({ member }) => member.shape === "function",
    );
    if (!isFunction && !replacesFunction && !isSameList(kept, inherited)) {
      throw new UnsafeMerge(
        getOther(definitions, own),
        `${key} drops an inherited value`,
      );
    }
    // A null entry must stay to disable a value that this result inherits.
    if (inherited.length && merged.length > 1 && merged.some(hasNullEntry)) {
      throw new UnsafeMerge(
        getOther(merged, own),
        `${key} disables an inherited value`,
      );
    }
    if (merged.length === 1) {
      if (first.spread) {
        spreads.add(first.spread);
        const siblings = getDefinitions(first.layer, getUnit).filter(
          ({ spread }) => spread === first.spread,
        );
        // Without one of its members, the spread cannot stay.
        const isWhole = siblings.every(({ member }) => {
          const all = byKey.get(member.key) ?? [];
          const rest = reduceDefinitions(all).filter(
            ({ layer }) => !layer.apart,
          );
          return rest.length === 1 && rest[0]?.member === member;
        });
        if (isWhole) {
          if (siblings[0]?.member === first.member) {
            variants.push({
              key: first.spread.key,
              code: writeMember(first.spread),
            });
          }
          continue;
        }
      }
      variants.push({
        key,
        code: writeMember(withDoc(first.member, definitions)),
      });
      continue;
    }
    variants.push({ key, code: writeJoinedVariant(merged, key) });
  }
  return { variants, removed };
}

/** Another style recipe than the last one of the chain, to keep apart. */
function getOther(definitions: Array<{ layer: Layer }>, own: Layer) {
  const other = definitions.find(({ layer }) => !layer.apart && layer !== own);
  if (!other) throw new Error(`${own.key} cannot stay as it is`);
  return other.layer.key;
}

/** A variant without a comment of its own keeps the one that it replaces. */
function withDoc(member: VariantMember, definitions: Definition[]) {
  if (member.doc) return member;
  const doc =
    definitions.map((item) => item.member.doc).findLast(Boolean) ?? "";
  return { ...member, doc };
}

function writeMember({ doc, code }: VariantMember) {
  return new CodeWriter().addComment(doc).add(code).code;
}

interface DefaultDefinition {
  layer: Layer;
  index: number;
  member: DefaultMember;
}

function getTree({ layer, member }: DefaultDefinition): Tree {
  if (member.shape === "reference") {
    const code = new CodeWriter().add(
      member.value,
      "(defaultValue, variants)",
    ).code;
    return {
      type: "leaf",
      comment: member.comment,
      value: { type: "expression", code, reads: true },
    };
  }
  const tree = toTree(member.body ?? [], layer.key);
  if (!member.comment) return tree;
  return { ...tree, comment: joinComments(member.comment, tree.comment) };
}

/**
 * Whether inherited defaults give the same result when they get no value, and
 * the result then falls back to the value, as `defaultValue = value` does.
 */
function passesValue(definitions: DefaultDefinition[], text: string) {
  const run = (start: string) => {
    let tree: Tree = {
      type: "leaf",
      comment: "",
      value: { type: "literal", text: start },
    };
    for (const definition of definitions) {
      tree = chain(tree, getTree(definition), definition.layer.key);
    }
    return tree;
  };
  const fallBack = (tree: Tree): Tree => {
    if (tree.type === "if") {
      return { ...tree, yes: fallBack(tree.yes), no: fallBack(tree.no) };
    }
    if (tree.value.type !== "literal") return tree;
    if (tree.value.text !== "undefined") return tree;
    return { ...tree, value: { type: "literal", text } };
  };
  try {
    return isSameTree(prune(run(text)), prune(fallBack(run("undefined"))));
  } catch (error) {
    if (error instanceof UnsafeMerge) return false;
    throw error;
  }
}

/**
 * The variants that the `refine` of the style recipes that stay apart reads.
 * What it sets because of them stays, also when they get another value later.
 */
function getWatchedVariants(
  layers: Layer[],
  getUnit: FlattenParams["getUnit"],
) {
  const watched = new Set<string>();
  for (const { apart, recipe } of layers) {
    if (!apart) continue;
    const writer = new CodeWriter();
    writeStatements(writer, recipe.refine ?? []);
    if (!/\bsetVariants\b/.test(writer.text)) continue;
    const codes = new Set([writer.code]);
    // The loop also visits what it adds, such as the code of a helper.
    for (const { text, names } of codes) {
      for (const [, name = ""] of text.matchAll(/\bvariants\.(\$\w+)/g)) {
        watched.add(name);
      }
      for (const { target, type } of names) {
        if (type || target.startsWith("~")) continue;
        codes.add(getUnit(target).code);
      }
    }
  }
  return watched;
}

function writeDefault(
  key: string,
  definitions: DefaultDefinition[],
  own: Layer,
  watched: Set<string>,
): Code | undefined {
  const lastStatic = definitions.findLast(
    ({ member }) => member.shape === "static",
  );
  const functions = definitions.filter(
    ({ member, layer }) => member.shape !== "static" && !layer.apart,
  );
  const fixed = lastStatic && !lastStatic.layer.apart ? lastStatic : undefined;
  if (!functions.length) {
    if (!fixed) return;
    const { comment, code } = fixed.member;
    return new CodeWriter().addComment(comment).add(code).code;
  }
  const inherited = definitions.filter(({ layer }) => layer.apart);
  const [first] = functions;
  if (!first) return;
  const late = inherited.find(
    ({ member, index }) => member.shape !== "static" && index > first.index,
  );
  if (late) {
    // The inherited one would run first, and not after it.
    throw new UnsafeMerge(
      getOther(functions, own),
      `the order of the defaults of ${key}`,
    );
  }
  let start = fixed;
  const inheritedStatic = inherited.findLast(
    ({ member }) => member.shape === "static",
  );
  if (fixed && inheritedStatic) {
    if (inheritedStatic.member.value.text === fixed.member.value.text) {
      start = undefined;
    } else {
      const other = fixed.layer === own ? functions : [fixed];
      throw new UnsafeMerge(
        getOther(other, own),
        `two fixed defaults of ${key}`,
      );
    }
  }
  const inheritedFunctions = inherited.filter(
    ({ member }) => member.shape !== "static",
  );
  if (start && inheritedFunctions.length) {
    const isSame = passesValue(inheritedFunctions, start.member.value.text);
    if (!isSame) {
      const other = start.layer === own ? functions : [start];
      throw new UnsafeMerge(
        getOther(other, own),
        `an inherited default of ${key} would not get the fixed one`,
      );
    }
  }
  if (start && watched.has(key)) {
    // As `defaultValue = value`, the fixed one comes after that `refine`.
    const other = start.layer === own ? functions : [start];
    throw new UnsafeMerge(
      getOther(other, own),
      `an inherited style recipe reads the fixed default of ${key}`,
    );
  }
  if (functions.length === 1 && !start && !("isChanged" in first.member)) {
    const { comment, code } = first.member;
    return new CodeWriter().addComment(comment).add(code).code;
  }
  let tree = getTree(first);
  for (const definition of functions.slice(1)) {
    const next = getTree(definition);
    const joined = countLeaves(next) > 1 ? joinTests(tree) : tree;
    if (countPasses(joined) > 1 && countLeaves(next) > 3) {
      throw new UnsafeMerge(
        getOther(functions, own),
        `the defaults of ${key} would repeat a lot of code`,
      );
    }
    tree = chain(joined, next, getOther(functions, own));
  }
  tree = prune(tree);
  const body = new CodeWriter();
  // The comment above the default is about all of it.
  const { comment } = tree;
  writeTree(
    body,
    functions.length === 1 && first.member.comment
      ? { ...tree, comment: "" }
      : tree,
  );
  const writer = new CodeWriter();
  if (functions.length === 1 && first.member.comment) {
    writer.addComment(comment);
  }
  writer.add(`${quoteKey(key)}(`);
  const usesDefault = /\bdefaultValue\b/.test(body.text);
  const usesVariants = readsVariants(body.code);
  if (usesDefault || usesVariants) {
    writer.add(usesDefault ? "defaultValue" : "_defaultValue");
    if (start && usesDefault) {
      writer.add(" = ", start.member.value);
    }
  }
  if (usesVariants) {
    writer.add(", variants");
  }
  writer.add(") {\n", body.code, "}");
  return writer.code;
}

function flattenDefaults(
  layers: Layer[],
  own: Layer,
  removed: Set<string>,
  watched: Set<string>,
) {
  const byKey = new Map<string, DefaultDefinition[]>();
  for (const [index, layer] of layers.entries()) {
    for (const member of layer.recipe.defaults) {
      if (removed.has(member.key)) continue;
      const definition = { layer, index, member };
      byKey.set(member.key, [...(byKey.get(member.key) ?? []), definition]);
    }
  }
  const defaults: FlatRecipe["defaults"] = [];
  for (const [key, definitions] of byKey) {
    const code = writeDefault(key, definitions, own, watched);
    if (code) {
      defaults.push({ key, code });
    }
  }
  return defaults;
}

function flattenRefine(layers: Layer[]) {
  const merged = layers.filter(({ apart, recipe }) => !apart && recipe.refine);
  if (!merged.length) return;
  const writer = new CodeWriter();
  const parts = merged.map(({ key, recipe }, index) => {
    const statements = recipe.refine ?? [];
    const isLast = index === merged.length - 1;
    const body = isLast ? statements : removeReturns(statements, key);
    const bodyWriter = new CodeWriter();
    writeStatements(bodyWriter, body);
    const { text, names } = bodyWriter;
    return {
      key,
      body,
      declared: body.flatMap((statement) =>
        statement.type === "code" ? statement.declares : [],
      ),
      /** The names that it has from outside of the style recipe. */
      outer: names.map(({ start, end }) => text.slice(start, end)),
    };
  });
  for (const [index, { body, declared, outer }] of parts.entries()) {
    // All parts share one scope, so none may hide a name that another one uses.
    for (const before of parts.slice(0, index)) {
      const name =
        declared.find((name) =>
          [...before.declared, ...before.outer].includes(name),
        ) ?? before.declared.find((name) => outer.includes(name));
      if (!name) continue;
      throw new UnsafeMerge(before.key, `two variables with the name ${name}`);
    }
    if (index) {
      writer.add("\n");
    }
    writeStatements(writer, body);
  }
  const parameters = ["variants", "setVariants", "addClass", "addStyle"].filter(
    (name) => new RegExp(`\\b${name}\\b`).test(writer.text),
  );
  return new CodeWriter().add(
    `refine({ ${parameters.join(", ")} }) {\n`,
    writer.code,
    "}",
  ).code;
}

export interface FlattenParams {
  layers: Layer[];
  /** The style recipes that the result extends. */
  bases: string[];
  getUnit: (key: string) => Unit;
  /** As in `Recipe.accepts`. */
  accepts?: Record<string, string[]>;
}

/**
 * Merges the layers of a chain. The last one is the style recipe itself. Throws
 * `UnsafeMerge` when one of them must stay apart.
 */
export function flatten({
  layers,
  bases,
  getUnit,
  accepts = {},
}: FlattenParams): FlatRecipe {
  const own = layers.at(-1);
  if (!own) throw new Error("An empty chain");
  const merged = layers.filter(({ apart }) => !apart);
  const styles = merged.filter(({ recipe }) => recipe.style);
  const [style] = styles;
  if (styles.length > 1 && style) {
    throw new UnsafeMerge(getOther([{ layer: style }], own), "two styles");
  }
  const { variants, removed } = flattenVariants(layers, own, getUnit);
  const facts: Facts = { removed, accepts };
  const simplified = layers.map((layer) => simplifyLayer(layer, own, facts));
  const watched = getWatchedVariants(layers, getUnit);
  return {
    extends: bases,
    classes: merged.flatMap(({ recipe }) => recipe.classes),
    style: style?.recipe.style,
    variants,
    defaults: flattenDefaults(simplified, own, removed, watched),
    refine: flattenRefine(simplified),
  };
}

export interface WriteFlatRecipeParams {
  name: string;
  key: string;
  recipe: FlatRecipe;
  getName: (key: string) => string;
}

export function writeFlatRecipe({
  name,
  key,
  recipe,
  getName,
}: WriteFlatRecipeParams): Code {
  const writer = new CodeWriter();
  writer.add("const ").addName(name, key).add(" = ");
  writer.addName("cv", "~clava#cv#cv").add("({\n");
  if (recipe.extends.length) {
    writer.add("extend: [");
    for (const [index, base] of recipe.extends.entries()) {
      writer.add(index ? ", " : "").addName(getName(base), base);
    }
    writer.add("],\n");
  }
  if (recipe.classes.length) {
    writer.add("class: ");
    writeParts(writer, recipe.classes);
    writer.add(",\n");
  }
  if (recipe.style) {
    writer.add("style: ", recipe.style, ",\n");
  }
  if (recipe.variants.length) {
    writer.add("variants: {\n");
    for (const { code } of recipe.variants) {
      writer.add(code, ",\n");
    }
    writer.add("},\n");
  }
  if (recipe.defaults.length) {
    writer.add("defaultVariants: {\n");
    for (const { code } of recipe.defaults) {
      writer.add(code, ",\n");
    }
    writer.add("},\n");
  }
  if (recipe.refine) {
    writer.add(recipe.refine, ",\n");
  }
  writer.add("});");
  return writer.code;
}
