/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Reads a program of TypeScript for the model of a version: the text of a node,
// and what the names in it lead to.
import fs from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import type {
  Code,
  CodeName,
  ExternalImport,
  Unit,
} from "ariakit/compose/model";
import { Project, ts } from "ts-morph";
import { toPosixPath } from "./path.ts";

export type { ts };

/** A folder with our components, styles, and helpers. */
export interface ModelRoot {
  dir: string;
  /** How the files of other folders import this one, such as `@ariakit/ui`. */
  importPath: string;
  /** Whether it needs Ariakit Plus. */
  isPlus: boolean;
}

export interface CodeReaderParams {
  roots: ModelRoot[];
  /** The code files of all roots. */
  paths: string[];
  /** A folder whose packages the files can import. */
  packageDir: string;
}

/** The comments above a node, without its indentation. */
export function getComment(node: ts.Node) {
  const { text } = node.getSourceFile();
  const ranges = ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [];
  return ranges
    .map(({ pos, end }) => dedent(text.slice(pos, end), getColumn(text, pos)))
    .join("\n");
}

function getColumn(text: string, position: number) {
  return position - (text.lastIndexOf("\n", position - 1) + 1);
}

/** Removes the indentation that a text has from its place in the source. */
function dedent(text: string, column: number) {
  if (!column) return text;
  return text.replace(new RegExp(`\\n {1,${column}}`, "g"), "\n");
}

function isInType(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isTypeNode(parent)) return true;
    if (ts.isInterfaceDeclaration(parent)) return true;
    if (ts.isTypeAliasDeclaration(parent)) return true;
    if (ts.isTypeParameterDeclaration(parent)) return true;
    if (ts.isStatement(parent)) return false;
  }
  return false;
}

/** Whether a name is in a value that a function of a style recipe returns. */
function isReturned(node: ts.Node) {
  let hasReturn = false;
  for (let child = node; child.parent; child = child.parent) {
    const { parent } = child;
    if (ts.isReturnStatement(parent)) {
      hasReturn = true;
    } else if (ts.isArrowFunction(parent) && parent.body === child) {
      hasReturn ||= !ts.isBlock(child);
    } else if (ts.isCallExpression(parent) && parent.expression !== child) {
      if (hasReturn && parent.expression.getText() === "cv") return true;
    }
  }
  return false;
}

/** Whether a style recipe with more variants cannot take its place. */
function isExactType(node: ts.Node) {
  const query = node.parent;
  if (!ts.isTypeQueryNode(query)) return false;
  const reference = query.parent;
  if (!ts.isTypeReferenceNode(reference)) return false;
  const { parent } = reference;
  // Such as `keyof VariantProps<typeof edge>`, which would have more names.
  if (ts.isTypeOperatorNode(parent)) return true;
  const name = reference.typeName.getText();
  return name === "RecipeLike" || name === "VariantPropsWithRecipe";
}

export function wrapCode(before: string, code: Code, after: string): Code {
  return {
    text: before + code.text + after,
    names: code.names.map((name) => ({
      ...name,
      start: name.start + before.length,
      end: name.end + before.length,
    })),
  };
}

/** Reads the names that lead from one file of ours to another one. */
export class CodeReader {
  readonly files: ts.SourceFile[];
  readonly checker: ts.TypeChecker;
  readonly externals: Record<string, ExternalImport> = {};
  readonly units = new Map<string, Unit>();
  /** The unit of each declaration that a name can lead to. */
  readonly declarationUnits = new Map<ts.Node, string>();
  readonly #roots: ModelRoot[];

  constructor({ roots, paths, packageDir }: CodeReaderParams) {
    this.#roots = roots;
    const known = new Set(paths.map((path) => resolve(path)));
    const project = new Project({
      compilerOptions: {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        jsx: ts.JsxEmit.Preserve,
        allowImportingTsExtensions: true,
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        types: [],
      },
      skipAddingFilesFromTsConfig: true,
      resolutionHost: (host, getOptions) => ({
        resolveModuleNames: (names, file) =>
          names.map((name) => {
            const path = this.#findFile(known, file, name);
            if (path) return { resolvedFileName: path };
            // The types of a package can be only in the app.
            for (const from of [file, join(packageDir, "index.ts")]) {
              const { resolvedModule } = ts.resolveModuleName(
                name,
                from,
                getOptions(),
                host,
              );
              if (resolvedModule) return resolvedModule;
            }
            return undefined;
          }),
      }),
    });
    const files = paths.map((path) => {
      // Git can write other line ends on Windows.
      const text = fs.readFileSync(path, "utf8").replaceAll("\r\n", "\n");
      return project.createSourceFile(path, text, { overwrite: true });
    });
    this.files = files.map((file) => file.compilerNode);
    this.checker = project.getTypeChecker().compilerObject;
  }

  /** Our file that an import leads to. */
  #findFile(known: Set<string>, from: string, name: string) {
    const root = this.#roots.find(({ importPath }) =>
      name.startsWith(`${importPath}/`),
    );
    if (!root && !name.startsWith(".")) return;
    const path = root
      ? join(root.dir, name.slice(root.importPath.length))
      : resolve(dirname(from), name);
    return [path, `${path}.ts`, `${path}.tsx`].find((path) => known.has(path));
  }

  isOwnImport(importText: string) {
    return (
      importText.startsWith(".") ||
      this.#roots.some(({ importPath }) =>
        importText.startsWith(`${importPath}/`),
      )
    );
  }

  getRoot(file: ts.SourceFile) {
    const path = resolve(file.fileName);
    const root = this.#roots.find(({ dir }) => path.startsWith(join(dir, "/")));
    if (!root) throw new Error(`${path} is in no folder of ours`);
    return root;
  }

  /** Such as `styles/control.ts`. */
  getModule(file: ts.SourceFile) {
    return toPosixPath(relative(this.getRoot(file).dir, file.fileName));
  }

  fail(node: ts.Node, message: string): never {
    const file = node.getSourceFile();
    const { line } = file.getLineAndCharacterOfPosition(node.getStart());
    throw new Error(`${basename(file.fileName)}:${line + 1}: ${message}`);
  }

  /**
   * The variable or the function that a name leads to, also in another file.
   */
  getDeclaration(node: ts.Expression) {
    if (!ts.isIdentifier(node)) return;
    let symbol = this.checker.getSymbolAtLocation(node);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) {
      symbol = this.checker.getAliasedSymbol(symbol);
    }
    return symbol?.valueDeclaration;
  }

  /** The unit or the import of a package that a name leads to. */
  #getTarget(node: ts.Identifier) {
    const { parent } = node;
    let symbol = this.checker.getSymbolAtLocation(node);
    if (ts.isShorthandPropertyAssignment(parent) && parent.name === node) {
      symbol = this.checker.getShorthandAssignmentValueSymbol(parent);
    }
    const [declaration] = symbol?.declarations ?? [];
    if (!symbol || !declaration) return;
    const isImport =
      ts.isImportSpecifier(declaration) ||
      ts.isNamespaceImport(declaration) ||
      ts.isImportClause(declaration);
    if (isImport) {
      const statement = ts.findAncestor(declaration, ts.isImportDeclaration);
      const specifier = statement?.moduleSpecifier;
      if (!specifier || !ts.isStringLiteral(specifier)) return;
      const target = this.checker.getAliasedSymbol(symbol).declarations ?? [];
      const key = target
        .map((item) => this.declarationUnits.get(item))
        .find(Boolean);
      if (key) return key;
      if (this.isOwnImport(specifier.text))
        this.fail(node, `${node.text} leads to no code of ours`);
      const imported = ts.isImportSpecifier(declaration)
        ? (declaration.propertyName ?? declaration.name).text
        : ts.isNamespaceImport(declaration)
          ? "*"
          : "default";
      const externalKey = `~${specifier.text}#${imported}#${node.text}`;
      this.externals[externalKey] = {
        module: specifier.text,
        imported,
        local: node.text,
      };
      return externalKey;
    }
    for (const target of symbol.declarations ?? []) {
      const key = this.declarationUnits.get(target);
      if (key) return key;
    }
    return;
  }

  /** The text of a node, with the names in it that lead somewhere. */
  getCode(node: ts.Node, start = node.getStart()): Code {
    const file = node.getSourceFile();
    const names: CodeName[] = [];
    const visit = (child: ts.Node) => {
      if (ts.isIdentifier(child)) {
        const target = this.#getTarget(child);
        if (target && child.getStart() >= start) {
          const name: CodeName = {
            start: child.getStart() - start,
            end: child.getEnd() - start,
            target,
          };
          if (isInType(child)) {
            name.type = true;
            if (isExactType(child)) {
              name.exact = true;
            }
          } else if (isReturned(child)) {
            name.returned = true;
          }
          if (ts.isShorthandPropertyAssignment(child.parent)) {
            name.shorthand = true;
          }
          names.push(name);
        }
      }
      ts.forEachChild(child, visit);
    };
    visit(node);
    return { text: file.text.slice(start, node.getEnd()), names };
  }
}
