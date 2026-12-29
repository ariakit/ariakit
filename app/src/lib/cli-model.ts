/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Builds the model of our UI components, from which the CLI composes the files
// of a project. It changes nothing in the source.
import fs from "node:fs";
import { basename, join } from "node:path";
import { createComposer } from "ariakit/compose";
import { createCssFinder, createDocCssFinder } from "ariakit/compose/find-css";
import type { CssUnit, Model, PublicName, Unit } from "ariakit/compose/model";
import { fileIdSchema } from "ariakit/protocol";
import type { FileId, Name, VersionFiles } from "ariakit/protocol";
import { ts } from "ts-morph";
import { CodeReader, getComment, wrapCode } from "./cli-model-code.ts";
import type { ModelRoot } from "./cli-model-code.ts";
import { getCssUnits } from "./cli-model-css.ts";
import { RecipeReader, unwrap } from "./cli-model-recipe.ts";
import { parseCode } from "./source-inline.ts";

const folders = ["utils", "styles", "react-utils", "components"];

export interface BuildModelParams {
  /** The folder of the app, whose packages have the types. */
  packageDir: string;
  roots: ModelRoot[];
  /** All CSS files, in the order in which they must be imported. */
  styleOrder: FileId[];
  /** The code of each example. */
  examples: Record<Name, VersionFiles>;
}

/** The files that a version has, and not the tests or the Solid components. */
function getSourceFiles(roots: ModelRoot[]) {
  return roots.flatMap(({ dir }) =>
    folders.flatMap((folder) =>
      fs
        .globSync("*.{ts,tsx}", { cwd: join(dir, folder) })
        .filter((name) => !/\.(?:test|solid)\./.test(name))
        .sort()
        .map((name) => join(dir, folder, name)),
    ),
  );
}

/** A helper for the server of an example, such as one that writes HTML. */
function isServerModule(module: string) {
  return module.endsWith(".server.ts");
}

function componentModule(name: string) {
  return `components/${name}.ariakit.react.tsx`;
}

function hasExport(node: ts.Statement) {
  if (!ts.canHaveModifiers(node)) return;
  const modifiers = ts.getModifiers(node) ?? [];
  return modifiers.find(({ kind }) => kind === ts.SyntaxKind.ExportKeyword);
}

/** Where the text of a statement starts without `export`. */
function getUnitStart(node: ts.Statement) {
  const modifier = hasExport(node);
  if (!modifier) return node.getStart();
  const rest = node.getSourceFile().text.slice(modifier.getEnd());
  return modifier.getEnd() + (rest.match(/^\s*/)?.[0].length ?? 0);
}

function getDeclaration(reader: CodeReader, node: ts.Statement) {
  if (ts.isVariableStatement(node)) {
    const [declaration, other] = node.declarationList.declarations;
    if (declaration && !other) return declaration;
    return reader.fail(node, "several declarations");
  }
  const isKnown =
    ts.isFunctionDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isTypeAliasDeclaration(node);
  return isKnown ? node : reader.fail(node, "an unknown statement");
}

function getUnitStatements(file: ts.SourceFile) {
  return file.statements.filter(
    (node) => !ts.isImportDeclaration(node) && !ts.isExportDeclaration(node),
  );
}

function callsHook(node: ts.Node): boolean {
  if (ts.isCallExpression(node)) {
    const { expression } = node;
    const callee = ts.isPropertyAccessExpression(expression)
      ? expression.name
      : expression;
    if (ts.isIdentifier(callee)) {
      if (callee.text === "createContext") return true;
      if (/^use(?:[A-Z]|$)/.test(callee.text)) return true;
    }
  }
  return !!ts.forEachChild(node, callsHook);
}

/** Such as `export type { Name } from "package"`. */
function addReexports(reader: CodeReader, file: ts.SourceFile) {
  const module = reader.getModule(file);
  for (const node of file.statements) {
    if (!ts.isExportDeclaration(node)) continue;
    const text = node.getText();
    if (!/ from "[^.]/.test(text)) {
      reader.fail(node, "an export of our own file");
    }
    const key = `${module}#export ${text}`;
    reader.units.set(key, {
      key,
      name: "",
      module,
      kind: "reexport",
      exported: true,
      doc: getComment(node),
      code: { text, names: [] },
      ...(reader.getRoot(file).isPlus && { plus: true as const }),
    });
  }
}

function getSourceName(reader: CodeReader, node: ts.Statement) {
  const name = getDeclaration(reader, node).name?.getText();
  return name ?? reader.fail(node, "a statement without a name");
}

/** The names that a file imports from packages. */
function getPackageNames(reader: CodeReader, file: ts.SourceFile) {
  return file.statements.flatMap((node) => {
    if (!ts.isImportDeclaration(node)) return [];
    const { importClause, moduleSpecifier } = node;
    if (!ts.isStringLiteral(moduleSpecifier)) return [];
    if (reader.isOwnImport(moduleSpecifier.text)) return [];
    const bindings = importClause?.namedBindings;
    const names = !bindings
      ? []
      : ts.isNamespaceImport(bindings)
        ? [bindings.name]
        : bindings.elements.map(({ name }) => name);
    return [importClause?.name, ...names].flatMap((name) => name?.text ?? []);
  });
}

/** Puts the name of the module into the name of one of its helpers. */
function addModuleName(name: string, module: string) {
  const words = basename(module).replace(/\..*$/, "").split("-");
  const upperWords = words.map((word) => word.toUpperCase());
  if (/^[A-Z][A-Z\d_]*$/.test(name)) return [...upperWords, name].join("_");
  const pascal = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  if (/^[A-Z]/.test(name)) return `${pascal}${name}`;
  // The name of a hook must start with `use`.
  const [, verb, rest] =
    /^(use|get|is|has|create|find)([A-Z].*)$/.exec(name) ?? [];
  if (verb) return `${verb}${pascal}${rest}`;
  const camel = pascal.charAt(0).toLowerCase() + pascal.slice(1);
  return `${camel}${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/**
 * Finds new names for the helpers that have the name of something else of ours
 * or of a package. The components of a project decide which code shares a file,
 * and a name must not depend on that, because a person can edit the code.
 */
function getNewNames(reader: CodeReader) {
  const taken = new Set(
    reader.files.flatMap((file) => getPackageNames(reader, file)),
  );
  const statements = reader.files.flatMap((file) =>
    getUnitStatements(file).map((node) => {
      const module = reader.getModule(file);
      const name = getSourceName(reader, node);
      const key = `${module}#${name}`;
      return { node, module, name, key, isExported: !!hasExport(node) };
    }),
  );
  const names = new Set([...taken, ...statements.map(({ name }) => name)]);
  const owners = new Map<string, string>();
  const newNames = new Map<string, string>();
  // The person imports what we export, so it must keep its name.
  statements.sort((a, b) => Number(b.isExported) - Number(a.isExported));
  for (const { node, module, name, key, isExported } of statements) {
    const owner = owners.get(name);
    // The overloads of a function have one name.
    if (owner === key || newNames.has(key)) continue;
    if (!owner && !taken.has(name)) {
      owners.set(name, key);
      continue;
    }
    if (isExported) {
      reader.fail(node, `another export or import has the name ${name}`);
    }
    const newName = addModuleName(name, module);
    if (names.has(newName)) {
      reader.fail(node, `other code has the names ${name} and ${newName}`);
    }
    names.add(newName);
    newNames.set(key, newName);
  }
  return newNames;
}

/** Adds a unit for each statement of our code. */
function addUnits(reader: CodeReader, recipes: RecipeReader) {
  const { units, files } = reader;
  const newNames = getNewNames(reader);
  const getNames = (node: ts.Statement) => {
    const module = reader.getModule(node.getSourceFile());
    const sourceName = getSourceName(reader, node);
    const name = newNames.get(`${module}#${sourceName}`) ?? sourceName;
    return { module, name, key: `${module}#${name}` };
  };
  for (const file of files) {
    for (const node of getUnitStatements(file)) {
      const { key } = getNames(node);
      reader.declarationUnits.set(getDeclaration(reader, node), key);
    }
  }
  for (const file of files) {
    addReexports(reader, file);
    for (const node of getUnitStatements(file)) {
      const declaration = getDeclaration(reader, node);
      const { module, name, key } = getNames(node);
      const code = reader.getCode(node, getUnitStart(node));
      const previous = units.get(key);
      if (previous) {
        // The overloads of a function are one unit.
        const text = `${previous.code.text}\n${hasExport(node) ? "export " : ""}`;
        const { names } = wrapCode(text, code, "");
        previous.code = {
          text: text + code.text,
          names: [...previous.code.names, ...names],
        };
        continue;
      }
      const unit: Unit = {
        key,
        name,
        module,
        kind: "const",
        exported: !!hasExport(node),
        doc: getComment(node),
        code,
        ...(callsHook(node) && { callsHook: true as const }),
        ...(reader.getRoot(file).isPlus && { plus: true as const }),
      };
      units.set(key, unit);
      if (ts.isFunctionDeclaration(declaration)) {
        unit.kind = "function";
        continue;
      }
      if (!ts.isVariableDeclaration(declaration)) {
        unit.kind = "type";
        continue;
      }
      if (!declaration.initializer) continue;
      const initializer = unwrap(declaration.initializer);
      if (ts.isIdentifier(initializer)) {
        unit.kind = "alias";
        unit.alias = code.names.at(-1)?.target;
        continue;
      }
      const isRecipe =
        ts.isCallExpression(initializer) &&
        initializer.expression.getText() === "cv";
      if (!isRecipe) continue;
      const [config] = initializer.arguments;
      if (!config || !ts.isObjectLiteralExpression(config)) {
        return reader.fail(node, "a style recipe without a config");
      }
      unit.kind = "recipe";
      unit.recipe = recipes.getRecipe(config);
    }
  }
}

/** Only another name of a style recipe is an alias, and not one of a number. */
function removeOtherAliases({ units }: CodeReader) {
  const isRecipe = ({ kind, alias = "" }: Unit): boolean => {
    const target = kind === "alias" ? units.get(alias) : undefined;
    return kind === "recipe" || (!!target && isRecipe(target));
  };
  for (const unit of units.values()) {
    if (unit.kind !== "alias" || isRecipe(unit)) continue;
    unit.kind = "const";
    delete unit.alias;
  }
}

/** Adds the members of the objects that style recipes spread. */
function addMembers(reader: CodeReader, recipes: RecipeReader) {
  const spreads = [...reader.units.values()]
    .flatMap(({ recipe }) => recipe?.variants ?? [])
    .filter(({ shape }) => shape === "spread");
  for (const { key } of spreads) {
    const unit = reader.units.get(key);
    const node = findDeclaration(reader, key);
    if (!unit || !node) throw new Error(`Nothing has the object ${key}`);
    if (unit.members) continue;
    const object = node.initializer && unwrap(node.initializer);
    if (!object || !ts.isObjectLiteralExpression(object)) {
      return reader.fail(node, "a spread of something that is no object");
    }
    unit.members = recipes.getVariantMembers(object);
  }
}

function findDeclaration({ declarationUnits }: CodeReader, key: string) {
  const [node] = [...declarationUnits].find(([, unit]) => unit === key) ?? [];
  return node && ts.isVariableDeclaration(node) ? node : undefined;
}

/** The literals that a variant of a style recipe takes, or null for others. */
function getAccepts({ checker }: CodeReader, node: ts.VariableDeclaration) {
  const type = checker.getTypeAtLocation(node.name);
  const method = type.getProperty("getVariants");
  const [signature] = method
    ? checker.getTypeOfSymbolAtLocation(method, node).getCallSignatures()
    : [];
  if (!signature) return null;
  const props = checker.getReturnTypeOfSignature(signature);
  const accepts = new Map<string, string[]>();
  for (const property of checker.getPropertiesOfType(props)) {
    const value = checker.getTypeOfSymbolAtLocation(property, node);
    const literals: string[] = [];
    let isOpen = false;
    for (const item of value.isUnion() ? value.types : [value]) {
      if (item.isStringLiteral()) {
        literals.push(JSON.stringify(item.value));
      } else if (item.isNumberLiteral()) {
        literals.push(String(item.value));
      } else if (item.flags & ts.TypeFlags.BooleanLiteral) {
        literals.push(checker.typeToString(item));
      } else if (item.flags & ts.TypeFlags.Null) {
        literals.push("null");
      } else if (
        !(item.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Never))
      ) {
        isOpen = true;
      }
    }
    if (isOpen) continue;
    accepts.set(property.name, literals);
  }
  return accepts;
}

/** Says which values each variant can have that our code compares. */
function addAccepts(reader: CodeReader, { comparedVariants }: RecipeReader) {
  if (!comparedVariants.size) return;
  for (const { key, recipe } of reader.units.values()) {
    if (!recipe) continue;
    const node = findDeclaration(reader, key);
    const accepts = node && getAccepts(reader, node);
    // Without the types, a merge could keep code that never runs, or take out
    // code that does.
    if (!accepts) throw new Error(`The style recipe ${key} has no type`);
    recipe.accepts = Object.fromEntries(
      [...accepts].filter(([name]) => comparedVariants.has(name)),
    );
  }
}

/** The modules in the order in which they load, dependencies first. */
function getModuleOrder(reader: CodeReader) {
  const uses = new Map<string, Set<string>>();
  for (const { module, code } of reader.units.values()) {
    const modules = uses.get(module) ?? new Set();
    uses.set(module, modules);
    for (const { target, type } of code.names) {
      const targetModule = reader.units.get(target)?.module;
      if (type || !targetModule) continue;
      modules.add(targetModule);
    }
  }
  const ordered = new Set<string>();
  const visited = new Set<string>();
  const visit = (module: string) => {
    if (visited.has(module)) return;
    visited.add(module);
    [...(uses.get(module) ?? [])].sort().forEach(visit);
    ordered.add(module);
  };
  // The free ones first, because a person without Ariakit Plus gets only them.
  const modules = reader.files.map((file) => ({
    module: reader.getModule(file),
    isPlus: reader.getRoot(file).isPlus,
  }));
  modules.sort((a, b) => Number(a.isPlus) - Number(b.isPlus));
  for (const { module } of modules) {
    visit(module);
  }
  return [...ordered];
}

function readStyles(roots: ModelRoot[], styleOrder: FileId[]) {
  return styleOrder.map((id) => {
    const root = roots.find(({ dir }) => fs.existsSync(join(dir, id)));
    if (!root) throw new Error(`There is no ${id}`);
    const text = fs.readFileSync(join(root.dir, id), "utf8");
    return { file: basename(id), text, isPlus: root.isPlus };
  });
}

/**
 * The name of a file without its endings. A style recipe that code for the
 * server needs too is in a file of its own, such as `card.styles.ts`.
 */
function getStem(id: FileId) {
  return basename(id).replace(/(?:\.styles)?\.tsx?$/, "");
}

/** The names that an example imports from our files, by the file. */
function getOwnImports(code: string) {
  const imports = new Map<FileId, string[]>();
  const { statements } = parseCode("example.tsx", code);
  for (const node of statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const { moduleSpecifier } = node;
    if (!ts.isStringLiteral(moduleSpecifier)) continue;
    const pattern = /^\..*\/((?:components|utils)\/[\w-]+(?:\.styles)?\.tsx?)$/;
    const [, path] = pattern.exec(moduleSpecifier.text) ?? [];
    const bindings = node.importClause?.namedBindings;
    if (!path || !bindings) continue;
    if (!ts.isNamedImports(bindings)) {
      throw new Error(`An example imports all of ${path}. Name each part.`);
    }
    const names = bindings.elements.map(
      ({ name, propertyName }) => (propertyName ?? name).text,
    );
    const id = fileIdSchema.parse(path);
    imports.set(id, [...(imports.get(id) ?? []), ...names]);
  }
  return imports;
}

/** The modules that a file of a version has. */
function getFileModules(id: FileId) {
  const stem = getStem(id);
  if (id.startsWith("components/")) {
    return [componentModule(stem), `styles/${stem}.ts`];
  }
  return [
    `utils/${stem}.ts`,
    `react-utils/${stem}.ts`,
    `react-utils/${stem}.react.ts`,
  ];
}

/** All units that these units need, also through others, with their CSS. */
function createCollector(units: Map<string, Unit>, css: CssUnit[]) {
  const findCssUnits = createCssFinder(css);
  const findDocUnits = createDocCssFinder(css);
  const cssUnits = new Map(css.map((unit) => [unit.key, unit]));
  return (keys: string[]) => {
    const found = new Set(keys);
    const styles = new Set<string>();
    // A set also visits what the loops add.
    for (const key of found) {
      const unit = units.get(key);
      if (!unit) continue;
      for (const { target } of unit.code.names) {
        found.add(target);
      }
      const own = [...findCssUnits(unit.code.text), ...findDocUnits(unit.doc)];
      for (const style of own) {
        styles.add(style);
      }
    }
    for (const key of styles) {
      for (const target of cssUnits.get(key)?.uses ?? []) {
        styles.add(target);
      }
    }
    return { found, styles };
  };
}

/**
 * Finds what our examples use, and what no component exports or brings. A
 * project must have it with each set of components.
 */
function getPublicNames(
  units: Map<string, Unit>,
  css: CssUnit[],
  examples: BuildModelParams["examples"],
) {
  const names = new Map<string, PublicName>();
  const publicCss = new Set<string>();
  const findCssUnits = createCssFinder(css);
  const collect = createCollector(units, css);
  const cssKinds = new Map(css.map(({ key, kind }) => [key, kind]));
  const partsByComponent = new Map<string, ReturnType<typeof collect>>();
  /** What the file of a component brings, which comes whole. */
  const getParts = (component: string) => {
    const module = componentModule(component);
    const parts =
      partsByComponent.get(component) ??
      collect(
        [...units.values()].flatMap((unit) =>
          unit.module === module ? unit.key : [],
        ),
      );
    partsByComponent.set(component, parts);
    return parts;
  };
  for (const [name, files] of Object.entries(examples)) {
    const codes = Object.entries(files)
      .filter(([id]) => !id.endsWith(".css"))
      .map(([, code]) => code);
    const imports = codes.flatMap((code) => [...getOwnImports(code)]);
    const components = imports
      .flatMap(([id]) => (id.startsWith("components/") ? getStem(id) : []))
      .sort();
    for (const [id, importedNames] of imports) {
      for (const importedName of importedNames) {
        const key = getFileModules(id)
          .map((module) => `${module}#${importedName}`)
          .find((key) => units.get(key)?.exported);
        if (!key) {
          throw new Error(
            `The example ${name} imports ${importedName}, which ${id} does not export`,
          );
        }
        if (key.startsWith("components/")) continue;
        const component = id.startsWith("components/")
          ? getStem(id)
          : (components.find((name) => getParts(name).found.has(key)) ??
            // No component needs it, so it comes along with the first one.
            components[0]);
        if (!component) {
          throw new Error(
            `The example ${name} imports ${importedName}, but no component`,
          );
        }
        names.set(`${key} ${component}`, { key, component });
      }
    }
    for (const key of codes.flatMap(findCssUnits)) {
      const kind = cssKinds.get(key);
      if (kind === "global") continue;
      if (components.some((name) => getParts(name).styles.has(key))) continue;
      if (kind !== "utility") {
        throw new Error(`The example ${name} needs ${key} without a component`);
      }
      publicCss.add(key);
    }
  }
  const sortedNames = [...names].sort(([a], [b]) => (a < b ? -1 : 1));
  return {
    names: sortedNames.map(([, name]) => name),
    styles: [...publicCss].sort(),
  };
}

/** Fails when the program could not compose a component, or all of them. */
function assertComposes(model: Model) {
  const { compose, composeModule } = createComposer(model);
  const { components } = model;
  for (const names of [...components.map((name) => [name]), components]) {
    compose({ components: names });
  }
  for (const module of model.modules.filter(isServerModule)) {
    composeModule(module);
  }
}

/** Reads our UI components. The same source always gives the same model. */
export function buildModel({
  packageDir,
  roots,
  styleOrder,
  examples,
}: BuildModelParams): Model {
  const reader = new CodeReader({
    roots,
    paths: getSourceFiles(roots),
    packageDir,
  });
  const recipes = new RecipeReader(reader);
  addUnits(reader, recipes);
  removeOtherAliases(reader);
  addMembers(reader, recipes);
  addAccepts(reader, recipes);
  const css = getCssUnits(readStyles(roots, styleOrder));
  const names = getPublicNames(reader.units, css, examples);
  const components = reader.files
    .map((file) => reader.getModule(file))
    .filter((module) => module.startsWith("components/"))
    .map((module) => basename(module, ".ariakit.react.tsx"));
  const model: Model = {
    format: 1,
    modules: getModuleOrder(reader),
    units: [...reader.units.values()],
    externals: reader.externals,
    css,
    components: components.sort(),
    publicNames: names.names,
    publicCss: names.styles,
  };
  assertComposes(model);
  return model;
}
