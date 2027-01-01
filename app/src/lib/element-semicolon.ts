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
import { parseCode } from "./source-inline.ts";

/**
 * Removes the semicolon after the elements that end a fence. The formatter adds
 * it when another statement comes before them, so a page can't leave it out.
 */
export function removeElementSemicolon(code: string, language: string) {
  if (language !== "tsx" && language !== "jsx") return code;
  const end = code.trimEnd();
  if (!end.endsWith(";")) return code;
  const statement = parseCode("fence.tsx", end).statements.at(-1);
  // The text can end with a comment that has a semicolon of its own.
  if (statement?.end !== end.length) return code;
  if (!ts.isExpressionStatement(statement)) return code;
  const { expression } = statement;
  const isElement =
    ts.isJsxElement(expression) ||
    ts.isJsxSelfClosingElement(expression) ||
    ts.isJsxFragment(expression);
  return isElement ? end.slice(0, -1) : code;
}
