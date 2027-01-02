/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

import fs from "node:fs";
import { ts } from "ts-morph";
import {
  getDeclaredNames,
  isInlinedFile,
  isInlinedStyleFile,
  parseCode,
} from "./source-inline.ts";

// The attributes that only change how an element looks. Variants, which start
// with $, are also in this group.
const STYLE_ATTRIBUTES = new Set(["class", "className", "classList", "style"]);

interface Edit {
  start: number;
  end: number;
  text: string;
}

/** An export of @ariakit/ui that an example imports. */
interface UiImport {
  file: string;
  name: string;
}

interface ExampleImports {
  /** The style components and style recipes, by their local names. */
  ui: Map<string, UiImport>;
  /** The local names of the namespaces of Ariakit, such as `ak`. */
  namespaces: Set<string>;
  /** The paths of other local files, by the local names of their exports. */
  files: Map<string, string>;
}

export interface GetComponentCodeParams {
  /** The path of the entry file of the example, which the errors name. */
  file: string;
  content: string;
  /** The local files that the import specifiers of the file resolve to. */
  imports: Record<string, string>;
}

function readImports(file: ts.SourceFile, imports: Record<string, string>) {
  const result: ExampleImports = {
    ui: new Map(),
    namespaces: new Set(),
    files: new Map(),
  };
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    if (!ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const { name: defaultName, namedBindings } = statement.importClause ?? {};
    const path = statement.moduleSpecifier.text;
    const target = imports[path];
    if (target && defaultName) {
      result.files.set(defaultName.text, path);
    }
    if (!namedBindings) continue;
    if (ts.isNamespaceImport(namedBindings)) {
      const { text } = namedBindings.name;
      if (/^@ariakit\/(?:react|solid)$/.test(path)) {
        result.namespaces.add(text);
      } else if (target) {
        result.files.set(text, path);
      }
      continue;
    }
    if (!target) continue;
    for (const { name, propertyName } of namedBindings.elements) {
      const imported = propertyName?.text ?? name.text;
      if (isInlinedFile(target)) {
        result.ui.set(name.text, { file: target, name: imported });
      } else {
        result.files.set(name.text, path);
      }
    }
  }
  return result;
}

function unwrapParentheses(node: ts.Expression) {
  return ts.isParenthesizedExpression(node) ? node.expression : node;
}

/**
 * Returns the element that a style component renders, such as `Role.div` for
 * `Frame`, or `Dialog` for the `Dialog` that renders `ak.Dialog`. Returns
 * undefined when the component does more than add its styles to one element,
 * because the code would be wrong without the component. So the component must
 * have exactly this form, or the same without variants:
 * @example
 * export function Frame(props: FrameProps) {
 *   const [variantProps, rest] = splitProps(props, frame);
 *   return <ak.Role.div {...frame.jsx(variantProps)} {...rest} />;
 * }
 */
function getRenderedElement({ file, name }: UiImport) {
  const component = parseCode(file, fs.readFileSync(file, "utf8"))
    .statements.filter(ts.isFunctionDeclaration)
    .find((statement) => statement.name?.text === name);
  const [parameter] = component?.parameters ?? [];
  // A component that names props takes them for itself.
  if (parameter?.name.getText() !== "props") return;
  const statements = [...(component?.body?.statements ?? [])];
  const last = statements.pop();
  if (!last || !ts.isReturnStatement(last) || !last.expression) return;
  const splitPattern =
    /^const \[variantProps, rest\] = splitProps\(props, \w+\);$/;
  if (!statements.every((node) => splitPattern.test(node.getText()))) return;
  const element = unwrapParentheses(last.expression);
  if (!ts.isJsxSelfClosingElement(element)) return;
  const attributes = element.attributes.properties.map((attribute) => {
    return attribute.getText().replace(/\{\.{3}\w+\.jsx\(variantProps\)\}/, "");
  });
  const props = statements.length ? "{...rest}" : "{...props}";
  if (attributes.join("") !== props) return;
  const tag = element.tagName.getText();
  // Another style component can add more.
  if (/^[A-Z]/.test(tag)) return;
  if (tag === "ak.Role") return "Role.div";
  return tag.replace(/^ak\./, "");
}

/**
 * Returns the element whose opening or closing tag has the node as its name.
 */
function getTagElement(node: ts.Node) {
  const { parent } = node;
  if (ts.isJsxClosingElement(parent)) return parent.parent.openingElement;
  if (!ts.isJsxOpeningLikeElement(parent)) return;
  return parent.tagName === node ? parent : undefined;
}

function getExampleFunction(file: ts.SourceFile) {
  return file.statements.filter(ts.isFunctionDeclaration).find((statement) => {
    return statement.modifiers?.some(
      ({ kind }) => kind === ts.SyntaxKind.DefaultKeyword,
    );
  });
}

/** Whether a statement is a directive, such as `"use client"`. */
function isDirective(statement: ts.Statement) {
  if (!ts.isExpressionStatement(statement)) return false;
  return ts.isStringLiteral(statement.expression);
}

/**
 * Returns the code of an example as a component page shows it: only the
 * elements that the example returns, and the statements that they use. It has
 * no imports, no function around the elements, and no styles. Style components
 * become the elements that they render, and an element that is there only for
 * its styles becomes its children. The result isn't formatted.
 * @example
 * // <Frame $p={4} className="grid">
 * //   <Button {...button.jsx()}>
 * //     <ButtonSlot>
 * //       <IconArrowBackUp aria-hidden />
 * //     </ButtonSlot>
 * //   </Button>
 * // </Frame>
 * // becomes
 * // <Button>
 * //   <IconArrowBackUp aria-hidden />
 * // </Button>
 */
export function getComponentCode({
  file: path,
  content,
  imports,
}: GetComponentCodeParams) {
  const file = parseCode(path, content);
  const { ui, namespaces, files } = readImports(file, imports);
  const example = getExampleFunction(file);
  const body: readonly ts.Statement[] = example?.body?.statements ?? [];
  const last = body.at(-1);
  if (!last || !ts.isReturnStatement(last) || !last.expression) {
    throw new Error(
      `A component page can't show ${path}, because its default export isn't a function that ends with the elements that it returns.`,
    );
  }
  if (example?.parameters.length) {
    throw new Error(
      `A component page can't show ${path}, because its default export has props, and the page doesn't show the function that gets them.`,
    );
  }

  const edits: Edit[] = [];
  const usedNames = new Set<string>();
  // The names of Ariakit that the code has in place of others.
  const writtenNames = new Set<string>();

  // Whether an expression is only the call of a style recipe, such as
  // `separator.jsx({ $my: 0 })`.
  const isStyleCall = (node: ts.Expression) => {
    if (!ts.isCallExpression(node)) return false;
    if (!ts.isPropertyAccessExpression(node.expression)) return false;
    const target = ui.get(node.expression.expression.getText());
    return !!target && isInlinedStyleFile(target.file);
  };

  const isStyle = (node: ts.Node) => {
    if (ts.isJsxSpreadAttribute(node)) return isStyleCall(node.expression);
    if (!ts.isJsxAttribute(node)) return false;
    const name = node.name.getText();
    return name.startsWith("$") || STYLE_ATTRIBUTES.has(name);
  };

  // The children without the line breaks and the indentation between them.
  const getShownChildren = ({ children }: ts.JsxElement) => {
    return children.filter((child) => {
      return !ts.isJsxText(child) || !child.containsOnlyTriviaWhiteSpaces;
    });
  };

  // Whether code outside JSX gets this element, such as the function that
  // returns it. An element around it that goes doesn't count.
  const isRoot = ({ parent }: ts.JsxElement): boolean => {
    if (ts.isJsxFragment(parent)) return false;
    if (!ts.isJsxElement(parent)) return true;
    return isRoot(parent) && isStyleElement(parent);
  };

  // Whether an element is in the example only for its styles, such as a slot
  // around an icon. A root stays unless its only child is an element or a
  // fragment, because the code needs one of them there. A plain div or span
  // stays too, because it isn't there for styles.
  const isStyleElement = (element: ts.JsxElement): boolean => {
    const { tagName, attributes } = element.openingElement;
    if (!attributes.properties.every(isStyle)) return false;
    const name = tagName.getText();
    const target = ui.get(name);
    if (!target && !attributes.properties.length) return false;
    const tag = target ? getRenderedElement(target) : name;
    if (!tag || !/^(?:Role\.)?(?:div|span)$/.test(tag)) return false;
    if (!isRoot(element)) return true;
    const [child, ...others] = getShownChildren(element);
    if (!child || others.length) return false;
    return !ts.isJsxText(child) && !ts.isJsxExpression(child);
  };

  // Removes the tags of an element, and the line breaks that they leave.
  const removeTags = (element: ts.JsxElement) => {
    const { openingElement, closingElement } = element;
    const shownChildren = getShownChildren(element);
    const start = shownChildren.at(0)?.pos ?? openingElement.end;
    const end = shownChildren.at(-1)?.end ?? start;
    edits.push({ start: openingElement.getStart(), end: start, text: "" });
    edits.push({ start: end, end: closingElement.end, text: "" });
  };

  const visitIdentifier = (node: ts.Identifier) => {
    const tagElement = getTagElement(node);
    // The tag of an element of HTML can have the name of a style recipe.
    if (tagElement && /^[a-z]/.test(node.text)) return;
    const filePath = files.get(node.text);
    if (filePath) {
      throw new Error(
        `A component page can't show ${path}, because it uses ${node.text} from ${filePath}, and the page doesn't show that file. Declare it in the example, or import a UI component by its name.`,
      );
    }
    const target = ui.get(node.text);
    if (!target) {
      usedNames.add(node.text);
      return;
    }
    if (!tagElement) {
      throw new Error(
        `A component page can't show ${path}, because it uses ${node.text} of @ariakit/ui in another way than as a tag or as a spread of only its call, such as {...button.jsx({})}.`,
      );
    }
    const element = getRenderedElement(target);
    if (!element) {
      throw new Error(
        `A component page can't show ${path}, because it can't tell that ${node.text} of ${target.file} only adds its styles to one element. In the example, use the element or the Ariakit component, with a style recipe if it needs styles.`,
      );
    }
    // An element of HTML has no render prop, so this needs Role. The props of a
    // spread can have one too.
    const mayRender = tagElement.attributes.properties.some((property) => {
      if (ts.isJsxSpreadAttribute(property)) return !isStyle(property);
      return property.name.getText() === "render";
    });
    const text = mayRender ? element : element.replace(/^Role\./, "");
    edits.push({ start: node.getStart(), end: node.getEnd(), text });
    // A lowercase tag is an element of HTML and not a variable.
    writtenNames.add(text.replace(/^[a-z].*|\..+/, ""));
  };

  // Collects the edits of the code that shows, and the names that it uses.
  const visit = (node: ts.Node): void => {
    if (isStyle(node)) {
      // The full start takes the space before the attribute too.
      edits.push({ start: node.getFullStart(), end: node.getEnd(), text: "" });
      return;
    }
    if (ts.isJsxElement(node) && isStyleElement(node)) {
      removeTags(node);
      node.children.forEach(visit);
      return;
    }
    if (ts.isIdentifier(node)) {
      visitIdentifier(node);
      return;
    }
    // The names of these aren't variables, except in brackets.
    if (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) {
      if (ts.isComputedPropertyName(node.name)) {
        visit(node.name);
      }
      if (node.initializer) {
        visit(node.initializer);
      }
      return;
    }
    if (ts.isPropertyAccessExpression(node) || ts.isQualifiedName(node)) {
      const isType = ts.isQualifiedName(node);
      const object = isType ? node.left : node.expression;
      const name = isType ? node.right : node.name;
      if (ts.isIdentifier(object) && namespaces.has(object.text)) {
        // ak.Separator becomes Separator.
        edits.push({ start: node.getStart(), end: name.getStart(), text: "" });
        writtenNames.add(name.text);
        return;
      }
      visit(object);
      return;
    }
    ts.forEachChild(node, visit);
  };

  const getText = (start: number, end: number) => {
    let text = content.slice(start, end);
    const inside = edits.filter(
      (edit) => edit.start >= start && edit.end <= end,
    );
    for (const edit of inside.sort((a, b) => b.start - a.start)) {
      text =
        text.slice(0, edit.start - start) +
        edit.text +
        text.slice(edit.end - start);
    }
    return text;
  };

  // The code has the statements of the file and of the function together, so a
  // name can't have two meanings.
  const bodyNames = new Set(body.flatMap(getDeclaredNames));
  const outerNames = [
    ...ui.keys(),
    ...namespaces,
    ...file.statements.flatMap(getDeclaredNames),
  ];
  const shadowed = outerNames.find((name) => bodyNames.has(name));
  if (shadowed) {
    throw new Error(
      `A component page can't show ${path}, because it declares ${shadowed} inside and outside of its default export.`,
    );
  }

  const elements = unwrapParentheses(last.expression);
  visit(elements);

  const statements = [
    ...file.statements.filter((statement) => {
      if (statement === example) return false;
      return !ts.isImportDeclaration(statement);
    }),
    ...body.slice(0, -1),
  ].filter((statement) => !isDirective(statement));
  const shown = new Set<ts.Statement>();
  const showUsed = () => {
    const { size } = shown;
    for (const statement of statements) {
      if (shown.has(statement)) continue;
      const names = getDeclaredNames(statement);
      if (!names.length && !ts.isExpressionStatement(statement)) {
        throw new Error(
          `A component page can't show ${path}, because it has a statement that isn't a declaration or an expression: ${statement.getText()}`,
        );
      }
      if (names.length && !names.some((name) => usedNames.has(name))) continue;
      shown.add(statement);
      visit(statement);
    }
    return shown.size > size;
  };
  // A statement that shows can use the names of others, before or after it, so
  // this repeats until it adds no more.
  while (showUsed()) {}
  const conflict = [...usedNames].find((name) => writtenNames.has(name));
  if (conflict) {
    throw new Error(
      `A component page can't show ${path}, because it uses the name ${conflict}, which is also a name of Ariakit in the code.`,
    );
  }
  const setup = statements
    .filter((statement) => shown.has(statement))
    // The full start takes the comments of the statement too.
    .map((statement) => getText(statement.getFullStart(), statement.getEnd()))
    .join("");
  return `${setup}\n\n${getText(elements.getStart(), elements.getEnd())}`.trim();
}
