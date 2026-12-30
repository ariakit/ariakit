/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Reads our style recipes for the model of a version. An unknown form of code
// stops it, so that no style is lost in silence.
import type {
  Code,
  Condition,
  DefaultMember,
  DefaultTest,
  MapEntry,
  Part,
  Recipe,
  Statement,
  Value,
  VariantCheck,
  VariantMember,
} from "ariakit/compose/model";
import { ts } from "ts-morph";
import { getComment, wrapCode } from "./cli-model-code.ts";
import type { CodeReader } from "./cli-model-code.ts";

type FunctionLike =
  | ts.MethodDeclaration
  | ts.ArrowFunction
  | ts.FunctionExpression;

export function unwrap(node: ts.Expression): ts.Expression {
  if (ts.isAsExpression(node)) {
    return unwrap(node.expression);
  }
  if (ts.isSatisfiesExpression(node)) {
    return unwrap(node.expression);
  }
  if (ts.isParenthesizedExpression(node)) {
    return unwrap(node.expression);
  }
  return node;
}

function isLiteral(node: ts.Expression) {
  if (ts.isStringLiteral(node)) return true;
  if (ts.isNumericLiteral(node)) return true;
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return true;
  if (node.kind === ts.SyntaxKind.NullKeyword) return true;
  return ts.isIdentifier(node) && node.text === "undefined";
}

function readsDefault(node: ts.Node): boolean {
  if (ts.isIdentifier(node) && node.text === "defaultValue") return true;
  return !!ts.forEachChild(node, readsDefault);
}

function getDefaultTest(node: ts.Expression): DefaultTest | undefined {
  if (!ts.isBinaryExpression(node)) return;
  if (!ts.isIdentifier(node.left)) return;
  if (node.left.text !== "defaultValue") return;
  if (!isLiteral(node.right)) return;
  const literal = node.right.getText();
  const { kind } = node.operatorToken;
  if (literal === "null" && kind === ts.SyntaxKind.EqualsEqualsToken) {
    return { operator: "null" };
  }
  if (literal === "null" && kind === ts.SyntaxKind.ExclamationEqualsToken) {
    return { operator: "not-null" };
  }
  if (kind === ts.SyntaxKind.EqualsEqualsEqualsToken) {
    return { operator: "is", literal };
  }
  if (kind === ts.SyntaxKind.ExclamationEqualsEqualsToken) {
    return { operator: "is-not", literal };
  }
  return;
}

const oppositeOperators = new Map<number, string>([
  [ts.SyntaxKind.EqualsEqualsToken, "!="],
  [ts.SyntaxKind.ExclamationEqualsToken, "=="],
  [ts.SyntaxKind.EqualsEqualsEqualsToken, "!=="],
  [ts.SyntaxKind.ExclamationEqualsEqualsToken, "==="],
]);
const negativeOperators = new Set<number>([
  ts.SyntaxKind.ExclamationEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
]);

function plain(text: string): Code {
  return { text, names: [] };
}

/** The names of a pattern, such as the ones of `const { a, b: [c] } = d`. */
function getBindingNames(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) =>
    ts.isOmittedExpression(element) ? [] : getBindingNames(element.name),
  );
}

function getDeclaredNames(node: ts.Statement) {
  if (ts.isVariableStatement(node)) {
    return node.declarationList.declarations.flatMap(({ name }) =>
      getBindingNames(name),
    );
  }
  const isNamed = ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node);
  return isNamed && node.name ? [node.name.text] : [];
}

export class RecipeReader {
  /** The variants that the source compares with a literal. */
  readonly comparedVariants = new Set<string>();
  readonly #reader: CodeReader;

  constructor(reader: CodeReader) {
    this.#reader = reader;
  }

  /** The entries of a list of classes, or undefined when it has a style. */
  getParts(node: ts.Expression): Part[] | undefined {
    if (ts.isArrayLiteralExpression(node)) {
      return node.elements.map((element) => ({
        comment: getComment(element),
        code: this.#reader.getCode(element),
      }));
    }
    if (ts.isObjectLiteralExpression(node)) return;
    return [{ comment: "", code: this.#reader.getCode(node) }];
  }

  getMemberKey(node: ts.ObjectLiteralElementLike) {
    const { name } = node;
    if (!name) this.#reader.fail(node, "a member without a name");
    if (ts.isIdentifier(name)) {
      return name.text;
    }
    if (ts.isStringLiteral(name)) {
      return name.text;
    }
    if (ts.isNumericLiteral(name)) {
      return name.text;
    }
    return this.#reader.fail(node, "a computed name");
  }

  getEntries(node: ts.ObjectLiteralExpression): MapEntry[] {
    return node.properties.map((property) => {
      if (!ts.isPropertyAssignment(property)) {
        return this.#reader.fail(property, "an entry that is no property");
      }
      const { initializer } = property;
      const isNull = initializer.kind === ts.SyntaxKind.NullKeyword;
      const parts = this.getParts(initializer);
      return {
        key: this.getMemberKey(property),
        comment: getComment(property),
        parts: isNull
          ? null
          : (parts ?? [
              { comment: "", code: this.#reader.getCode(initializer) },
            ]),
        joins: !!parts,
      };
    });
  }

  getInitializer(node: ts.Expression): ts.Expression | undefined {
    const declaration = this.#reader.getDeclaration(node);
    if (!declaration || !ts.isVariableDeclaration(declaration)) return;
    return declaration.initializer && unwrap(declaration.initializer);
  }

  isFunctionName(node: ts.Expression) {
    const declaration = this.#reader.getDeclaration(node);
    return !!declaration && ts.isFunctionDeclaration(declaration);
  }

  getVariantMembers(node: ts.ObjectLiteralExpression): VariantMember[] {
    return node.properties.map((property): VariantMember => {
      const doc = getComment(property);
      const code = this.#reader.getCode(property);
      if (ts.isSpreadAssignment(property)) {
        const unit = code.names[0]?.target;
        if (!unit) {
          return this.#reader.fail(property, "a spread of an unknown object");
        }
        return { key: unit, doc, shape: "spread", code, unit };
      }
      const key = this.getMemberKey(property);
      const base = { key, doc, code };
      if (ts.isMethodDeclaration(property)) {
        return { ...base, shape: "function" };
      }
      if (!ts.isPropertyAssignment(property)) {
        return this.#reader.fail(property, "an unknown member of the variants");
      }
      const initializer = unwrap(property.initializer);
      if (ts.isArrowFunction(initializer)) {
        return { ...base, shape: "function" };
      }
      if (initializer.kind === ts.SyntaxKind.NullKeyword) {
        return { ...base, shape: "null" };
      }
      if (ts.isObjectLiteralExpression(initializer)) {
        const isResult = initializer.properties.some((child) =>
          ["class", "style"].includes(child.name?.getText() ?? ""),
        );
        if (isResult) {
          return this.#reader.fail(property, "a shorthand with a style");
        }
        return { ...base, shape: "map", entries: this.getEntries(initializer) };
      }
      if (this.isFunctionName(initializer)) {
        const unit = this.#reader.getCode(initializer).names[0]?.target;
        return { ...base, shape: "function", unit };
      }
      const target = this.getInitializer(initializer);
      if (target) {
        const unit = this.#reader.getCode(initializer).names[0]?.target;
        if (ts.isArrowFunction(target)) {
          return { ...base, shape: "function", unit };
        }
        if (ts.isObjectLiteralExpression(target)) {
          return {
            ...base,
            shape: "map",
            entries: this.getEntries(target),
            unit,
          };
        }
      }
      const parts = this.getParts(initializer);
      if (!parts) {
        return this.#reader.fail(property, "an unknown value of a variant");
      }
      return { ...base, shape: "class", parts };
    });
  }

  getVariantCheck(node: ts.Expression): VariantCheck | undefined {
    if (ts.isPrefixUnaryExpression(node)) {
      if (node.operator !== ts.SyntaxKind.ExclamationToken) return;
      const check = this.getVariantCheck(unwrap(node.operand));
      if (check?.operator !== "true") return;
      return { ...check, operator: "false" };
    }
    const isBinary = ts.isBinaryExpression(node);
    const target = isBinary ? node.left : node;
    if (!ts.isPropertyAccessExpression(target)) return;
    if (target.expression.getText() !== "variants") return;
    const variant = target.name.text;
    if (!isBinary) {
      return { variant, operator: "true" };
    }
    const { kind } = node.operatorToken;
    const literal = node.right.getText();
    if (!isLiteral(node.right)) return;
    if (literal === "null" || literal === "undefined") {
      // With one `=` less, both mean the same.
      if (kind === ts.SyntaxKind.EqualsEqualsToken) {
        return { variant, operator: "null" };
      }
      if (kind === ts.SyntaxKind.ExclamationEqualsToken) {
        return { variant, operator: "not-null" };
      }
    }
    if (kind === ts.SyntaxKind.EqualsEqualsEqualsToken) {
      this.comparedVariants.add(variant);
      return { variant, operator: "is", literal };
    }
    if (kind === ts.SyntaxKind.ExclamationEqualsEqualsToken) {
      this.comparedVariants.add(variant);
      return { variant, operator: "is-not", literal };
    }
    return;
  }

  getCondition(node: ts.Expression): Condition {
    return { ...this.getOpposites(node), check: this.getVariantCheck(node) };
  }

  getOpposites(node: ts.Expression): Condition {
    const yes = this.#reader.getCode(node);
    const test = getDefaultTest(node);
    if (
      ts.isPrefixUnaryExpression(node) &&
      node.operator === ts.SyntaxKind.ExclamationToken
    ) {
      const no = this.#reader.getCode(unwrap(node.operand));
      return { yes, no, key: no.text, positive: false, test };
    }
    if (ts.isBinaryExpression(node)) {
      const { kind } = node.operatorToken;
      const opposite = oppositeOperators.get(kind);
      if (opposite) {
        const start = node.operatorToken.getStart() - node.getStart();
        const end = node.operatorToken.getEnd() - node.getStart();
        const shift = opposite.length - (end - start);
        const no: Code = {
          text: yes.text.slice(0, start) + opposite + yes.text.slice(end),
          names: yes.names.map((name) =>
            name.start < start
              ? name
              : { ...name, start: name.start + shift, end: name.end + shift },
          ),
        };
        const positive = !negativeOperators.has(kind);
        return { yes, no, key: positive ? yes.text : no.text, positive, test };
      }
      return {
        yes,
        no: wrapCode("!(", yes, ")"),
        key: yes.text,
        positive: true,
        test,
      };
    }
    const isPlain =
      ts.isIdentifier(node) ||
      ts.isPropertyAccessExpression(node) ||
      ts.isCallExpression(node);
    return {
      yes,
      no: isPlain ? wrapCode("!", yes, "") : wrapCode("!(", yes, ")"),
      key: yes.text,
      positive: true,
      test,
    };
  }

  getValue(node: ts.Expression): Value {
    if (ts.isParenthesizedExpression(node)) {
      return this.getValue(node.expression);
    }
    if (ts.isIdentifier(node) && node.text === "defaultValue") {
      return { type: "pass" };
    }
    if (isLiteral(node)) {
      return { type: "literal", text: node.getText() };
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken &&
      ts.isIdentifier(node.left) &&
      node.left.text === "defaultValue" &&
      !readsDefault(node.right)
    ) {
      const code = this.#reader.getCode(unwrap(node.right));
      const literal = isLiteral(node.right) ? node.right.getText() : undefined;
      return { type: "fallback", code, literal };
    }
    return {
      type: "expression",
      code: this.#reader.getCode(node),
      reads: readsDefault(node),
    };
  }

  getStatements(nodes: readonly ts.Statement[]): Statement[] {
    return nodes.map((node): Statement => {
      const comment = getComment(node);
      if (ts.isReturnStatement(node)) {
        const value = node.expression && this.getValue(node.expression);
        return { type: "return", comment, value };
      }
      if (ts.isIfStatement(node) && !node.elseStatement) {
        const { thenStatement } = node;
        const body = ts.isBlock(thenStatement)
          ? this.getStatements(thenStatement.statements)
          : this.getStatements([thenStatement]);
        return {
          type: "if",
          comment,
          condition: this.getCondition(node.expression),
          body,
        };
      }
      const hasReturn = (child: ts.Node): boolean => {
        if (ts.isReturnStatement(child)) return true;
        if (ts.isFunctionLike(child)) return false;
        return !!ts.forEachChild(child, hasReturn);
      };
      if (hasReturn(node)) {
        return {
          type: "code",
          comment,
          code: this.#reader.getCode(node),
          declares: [],
          opaque: true,
        };
      }
      return {
        type: "code",
        comment,
        code: this.#reader.getCode(node),
        declares: getDeclaredNames(node),
      };
    });
  }

  getBody(node: FunctionLike): Statement[] {
    if (!node.body) {
      return this.#reader.fail(node, "a function without a body");
    }
    if (ts.isBlock(node.body)) {
      return this.getStatements(node.body.statements);
    }
    return [{ type: "return", comment: "", value: this.getValue(node.body) }];
  }

  assertParameters(node: FunctionLike) {
    const names = node.parameters.map((parameter) => parameter.name.getText());
    const [first = "defaultValue", second = "variants"] = names;
    if (
      first.replace("_", "") !== "defaultValue" ||
      second !== "variants" ||
      names.length > 2
    ) {
      this.#reader.fail(
        node,
        `a default with the parameters ${names.join(", ")}`,
      );
    }
  }

  getDefaultMembers(node: ts.ObjectLiteralExpression): DefaultMember[] {
    return node.properties.map((property): DefaultMember => {
      const key = this.getMemberKey(property);
      const comment = getComment(property);
      const code = this.#reader.getCode(property);
      const base = { key, comment, code };
      if (ts.isMethodDeclaration(property)) {
        this.assertParameters(property);
        return {
          ...base,
          shape: "function",
          value: plain(""),
          body: this.getBody(property),
        };
      }
      if (!ts.isPropertyAssignment(property)) {
        return this.#reader.fail(property, "an unknown member of the defaults");
      }
      const { initializer } = property;
      const value = this.#reader.getCode(initializer);
      if (ts.isArrowFunction(initializer)) {
        this.assertParameters(initializer);
        return {
          ...base,
          shape: "function",
          value,
          body: this.getBody(initializer),
        };
      }
      if (this.isFunctionName(initializer)) {
        return { ...base, shape: "reference", value };
      }
      return { ...base, shape: "static", value };
    });
  }

  getRecipe(node: ts.ObjectLiteralExpression): Recipe {
    const recipe: Recipe = {
      extends: [],
      classes: [],
      variants: [],
      defaults: [],
    };
    for (const property of node.properties) {
      const key = this.getMemberKey(property);
      if (key === "refine") {
        if (!ts.isMethodDeclaration(property)) {
          return this.#reader.fail(property, "a refine that is no method");
        }
        recipe.refine = this.getBody(property);
        continue;
      }
      if (!ts.isPropertyAssignment(property)) {
        return this.#reader.fail(
          property,
          "an unknown member of a style recipe",
        );
      }
      const { initializer } = property;
      if (key === "extend" && ts.isArrayLiteralExpression(initializer)) {
        for (const element of initializer.elements) {
          const target = this.#reader.getCode(element).names[0]?.target;
          if (!target) {
            return this.#reader.fail(element, "an unknown style recipe");
          }
          recipe.extends.push(target);
        }
        continue;
      }
      if (key === "class") {
        const parts = this.getParts(initializer);
        if (!parts) {
          return this.#reader.fail(property, "unknown classes");
        }
        // The comment above `class` is about its first entry.
        const [first] = parts;
        const comment = getComment(property);
        if (first && comment) {
          first.comment = [comment, first.comment].filter(Boolean).join("\n");
        }
        recipe.classes = parts;
        continue;
      }
      if (key === "variants" && ts.isIdentifier(initializer)) {
        const code = wrapCode("...", this.#reader.getCode(initializer), "");
        const unit = code.names[0]?.target;
        if (!unit) {
          return this.#reader.fail(property, "unknown variants");
        }
        recipe.variants = [{ key: unit, doc: "", shape: "spread", code, unit }];
        continue;
      }
      if (!ts.isObjectLiteralExpression(initializer)) {
        return this.#reader.fail(property, `an unknown value of ${key}`);
      }
      if (key === "style") {
        recipe.style = this.#reader.getCode(initializer);
      } else if (key === "variants") {
        recipe.variants = this.getVariantMembers(initializer);
      } else if (key === "defaultVariants") {
        recipe.defaults = this.getDefaultMembers(initializer);
      } else {
        return this.#reader.fail(
          property,
          `an unknown key ${key} of a style recipe`,
        );
      }
    }
    return recipe;
  }
}
