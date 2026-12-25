/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ts } from "ts-morph";
import { getDeclaredNames, isTypeImport, parseCode } from "./source-inline.ts";

interface CodeImport {
  path: string;
  isType: boolean;
  /** The place of the path with its quotes. */
  start: number;
  end: number;
}

interface CodeFacts {
  /** Real imports only. Code in a string, which an example shows, is none. */
  imports: CodeImport[];
  exports: string[];
  /** Whether the file calls a hook or `createContext`. */
  callsHook: boolean;
}

function hasModifier(
  statement: ts.Statement,
  kind: ts.SyntaxKind.ExportKeyword | ts.SyntaxKind.DefaultKeyword,
) {
  if (!ts.canHaveModifiers(statement)) return false;
  const modifiers = ts.getModifiers(statement) ?? [];
  return modifiers.some((modifier) => modifier.kind === kind);
}

function getExportedNames(statement: ts.Statement, name: string) {
  if (ts.isExportAssignment(statement)) return ["default"];
  if (ts.isExportDeclaration(statement)) {
    const clause = statement.exportClause;
    // Without the names, nobody can tell which file has them after an update.
    if (!clause) {
      throw new Error(`${name} has an export without names. Name them.`);
    }
    if (ts.isNamespaceExport(clause)) return [clause.name.text];
    return clause.elements.map((element) => element.name.text);
  }
  if (!hasModifier(statement, ts.SyntaxKind.ExportKeyword)) return [];
  if (hasModifier(statement, ts.SyntaxKind.DefaultKeyword)) return ["default"];
  return getDeclaredNames(statement);
}

/** Returns the literal of the path of a static, dynamic, or type import. */
function getImportLiteral(node: ts.Node) {
  if (ts.isImportDeclaration(node)) return node.moduleSpecifier;
  if (ts.isExportDeclaration(node)) return node.moduleSpecifier;
  if (ts.isImportTypeNode(node)) {
    return ts.isLiteralTypeNode(node.argument)
      ? node.argument.literal
      : undefined;
  }
  if (!ts.isCallExpression(node)) return;
  if (node.expression.kind !== ts.SyntaxKind.ImportKeyword) return;
  return node.arguments[0];
}

function isHookCall(node: ts.Node) {
  if (!ts.isCallExpression(node)) return false;
  const { expression } = node;
  const callee = ts.isPropertyAccessExpression(expression)
    ? expression.name
    : expression;
  if (!ts.isIdentifier(callee)) return false;
  if (callee.text === "createContext") return true;
  return /^use(?:[A-Z]|$)/.test(callee.text);
}

/** Reads what the manifest says about a code file. */
export function readCode(name: string, code: string): CodeFacts {
  const file = parseCode(name, code);
  const imports: CodeImport[] = [];
  let callsHook = false;
  const visit = (node: ts.Node) => {
    const literal = getImportLiteral(node);
    if (literal) {
      if (!ts.isStringLiteralLike(literal)) {
        throw new Error(`${name} has an import without a fixed path`);
      }
      const start = literal.getStart(file);
      const isType = isTypeImport(node);
      imports.push({
        path: literal.text,
        isType,
        start,
        end: literal.getEnd(),
      });
    }
    callsHook ||= isHookCall(node);
    ts.forEachChild(node, visit);
  };
  visit(file);
  const exports = file.statements.flatMap((statement) =>
    getExportedNames(statement, name),
  );
  // An overload has the same name.
  return { imports, exports: [...new Set(exports)], callsHook };
}

/**
 * Takes out the line `"use client"`. The CLI writes it for the projects that
 * need it.
 */
export function removeClientLine(name: string, code: string) {
  const file = parseCode(name, code);
  for (const statement of file.statements) {
    if (!ts.isExpressionStatement(statement)) break;
    const { expression } = statement;
    if (!ts.isStringLiteral(expression)) break;
    if (expression.text !== "use client") continue;
    const end = code.slice(statement.end).match(/^\s*/)?.[0].length ?? 0;
    return (
      code.slice(0, statement.getStart(file)) + code.slice(statement.end + end)
    );
  }
  return code;
}

/** Writes other paths into the imports of a code file. */
export function replaceImports(
  name: string,
  code: string,
  getPath: (path: string) => string,
) {
  let result = code;
  for (const { path, start, end } of readCode(name, code).imports.reverse()) {
    const text = JSON.stringify(getPath(path));
    result = result.slice(0, start) + text + result.slice(end);
  }
  return result;
}
