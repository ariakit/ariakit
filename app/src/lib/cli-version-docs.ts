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
import { basename, dirname, join } from "node:path";
import type { Name } from "ariakit/protocol";
import { Project, ts } from "ts-morph";
import { removeElementSemicolon } from "./element-semicolon.ts";
import { toPosixPath } from "./path.ts";
import { isInlinedFile } from "./source-inline.ts";

export interface Page {
  title: string;
  content: string;
}

// The drawings of a page and their imports. A code block can't match, because
// neither the folder of the drawings nor `client:` is in our examples.
const drawingPattern =
  /^(?:import .+ from "#app\/components\/drawing\/.+";|<\w+ client:\w+ \/>)\n+/gm;

const frameImportPattern =
  /^import ComponentExample from "#app\/components\/component-example\.astro";\n+/gm;
const exampleImportPattern =
  /^import \w+, \{\s*source as (\w+),?\s*\} from "\.\/([^"]+)\/preview\.astro";\n+/gm;
const examplePattern =
  /^<ComponentExample\s+source=\{(\w+)\}[\s\S]*?\n<\/ComponentExample>$/gm;

/**
 * Names the examples that the text of a component page shows. Only the site can
 * show them, and their code is not in the text.
 */
function nameExamples(content: string, name: string) {
  const folders = new Map<string, string>();
  const text = content
    .replace(frameImportPattern, "")
    .replace(exampleImportPattern, (_, source: string, folder: string) => {
      folders.set(source, folder);
      return "";
    });
  return text.replace(examplePattern, (_, source: string) => {
    const folder = folders.get(source);
    if (!folder) {
      throw new Error(`The page ${name} has no import for ${source}`);
    }
    return `See the example \`${name}/${folder}\`.`;
  });
}

/** Reads the page of a recipe, or of a component for `components/<name>`. */
export function readPage(source: string, name: string): Page | null {
  const dir = name.startsWith("components/") ? "docs" : "recipes";
  const path = join(source, "app/src", dir, name, "index.mdx");
  if (!fs.existsSync(path)) return null;
  const text = fs.readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  const parts = /^---\n(?<data>[\s\S]*?)\n---\n(?<content>[\s\S]*)$/.exec(text);
  const title = /^title: (?<title>.+)$/m.exec(parts?.groups?.data ?? "");
  if (!parts?.groups?.content || !title?.groups?.title) {
    throw new Error(`${path} has no title`);
  }
  // Only the site can show the drawings.
  const content = parts.groups.content.replace(drawingPattern, "");
  return {
    title: title.groups.title,
    content: nameExamples(content, name).trim(),
  };
}

// A fence in the page of a recipe can start with a file name, such as
// `card.tsx`.
const elementFencePattern =
  /^(?<start>```(?:[^\s`]+\.)?(?<language>[jt]sx)\b.*\n)(?<code>[\s\S]*?)(?=\n```$)/gm;

// Joins with one empty line, and leaves out the parts without a text. The code
// of a fence ends without the semicolon that the site doesn't show either.
function joinDocs(blocks: string[]) {
  const text = blocks.filter(Boolean).join("\n\n").trim();
  const docs = text.replace(
    elementFencePattern,
    (_, start: string, language: string, code: string) =>
      `${start}${removeElementSemicolon(code, language)}`,
  );
  return `${docs}\n`;
}

interface GetExampleDocsParams {
  title: string;
  description: string;
  /** The page, for the first example of a recipe or of a component. */
  page?: Page | null;
  /** The first example of the recipe, for all others. */
  first?: Name;
}

export function getExampleDocs({
  title,
  description,
  page,
  first,
}: GetExampleDocsParams) {
  const hint = first
    ? `Read the docs of \`${first}\` first. They explain the parts that this example uses.`
    : "";
  return joinDocs([`# ${title}`, description, page?.content ?? "", hint]);
}

interface Prop {
  name: string;
  type: string;
  docs: string;
  /** The value of the tag `@default`. */
  defaultValue: string;
  /** The name of the file that declares it, such as `button` or `edge`. */
  file: string;
  /** Whether a style recipe declares it. */
  isVariant: boolean;
}

/** A type that the props of a component build on. */
interface Base {
  /** Such as `` the props of `Button` of `ui/button` ``. */
  text: string;
  /** Our component that has the props, as the file and the export. */
  component?: string;
}

interface ComponentExport {
  name: string;
  docs: string;
  examples: string[];
  bases: Base[];
  props: Prop[];
  /** The text of a type. */
  type?: string;
}

const elementPropsPattern =
  /^(?:ak\.Role|ak\.Focusable|(?:React\.)?Component)Props$/;

function isStringIntersection(type: ts.Type) {
  if (!type.isIntersection()) return false;
  return type.types.some((part) => part.flags & ts.TypeFlags.String);
}

/** Each value of a type, because `GapValue` and others are not exported. */
function getTypeText(checker: ts.TypeChecker, type: ts.Type) {
  const members = type.isUnion() ? type.types : [type];
  const texts = members.map((member) => {
    if (member.flags & ts.TypeFlags.Undefined) return "";
    if (member.flags & ts.TypeFlags.BooleanLiteral) return "boolean";
    // `string & {}` is a string that keeps the suggestions of an editor.
    if (isStringIntersection(member)) return "string";
    return checker.typeToString(
      member,
      undefined,
      ts.TypeFormatFlags.NoTruncation,
    );
  });
  const types = [...new Set(texts.filter(Boolean))];
  const names = types.filter((text) => text.startsWith('"'));
  const others = types.filter((text) => !text.startsWith('"'));
  return [...names, ...others].join(" | ");
}

function oneLine(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

/** The text of a comment. Git can write its line ends in another way. */
function getCommentText(parts?: ts.SymbolDisplayPart[]) {
  return ts.displayPartsToString(parts).replaceAll("\r\n", "\n");
}

/** The name of a file in our package without its endings. */
function getStem(file: string) {
  return basename(file).replace(/\..*$/, "");
}

function joinWords(words: string[]) {
  if (words.length < 3) return words.join(" and ");
  return `${words.slice(0, -1).join(", ")}, and ${words.at(-1)}`;
}

function code(text: string) {
  return text.includes("`") ? `\`\` ${text} \`\`` : `\`${text}\``;
}

/** Reads the exports of all components with the types that they have. */
class ComponentReader {
  readonly #program: ts.Program;
  readonly #checker: ts.TypeChecker;

  constructor(source: string, files: string[]) {
    const project = new Project({
      tsConfigFilePath: join(source, "packages/ariakit-ui/tsconfig.react.json"),
      skipAddingFilesFromTsConfig: true,
      // The options of a project that writes files would refuse this one.
      compilerOptions: { composite: false, noEmit: true },
    });
    project.addSourceFilesAtPaths(files.map(toPosixPath));
    project.resolveSourceFileDependencies();
    this.#program = project.getProgram().compilerObject;
    this.#checker = this.#program.getTypeChecker();
  }

  read(file: string) {
    const sourceFile = this.#program.getSourceFile(toPosixPath(file));
    const symbol = sourceFile && this.#checker.getSymbolAtLocation(sourceFile);
    if (!symbol) throw new Error(`${file} exports nothing`);
    return this.#checker
      .getExportsOfModule(symbol)
      .map((exported) => this.#readExport(exported))
      .filter((exported) => exported != null);
  }

  #resolve(symbol: ts.Symbol) {
    const isAlias = symbol.flags & ts.SymbolFlags.Alias;
    return isAlias ? this.#checker.getAliasedSymbol(symbol) : symbol;
  }

  #getDocs(symbol: ts.Symbol) {
    const parts = symbol.getDocumentationComment(this.#checker);
    const paragraphs = getCommentText(parts).split(/\n{2,}/);
    // The lines of a list stay.
    const lines = paragraphs.map((text) =>
      /^\s*[-*] /m.test(text) ? text : oneLine(text),
    );
    return lines.join("\n\n");
  }

  #getTags(symbol: ts.Symbol, name: string) {
    return symbol
      .getJsDocTags(this.#checker)
      .filter((tag) => tag.name === name)
      .map((tag) => getCommentText(tag.text).trim());
  }

  #readExport(exported: ts.Symbol): ComponentExport | null {
    const { name } = exported;
    const symbol = this.#resolve(exported);
    const declaration = symbol.declarations?.[0];
    if (!declaration) throw new Error(`Nothing declares ${name}`);
    const docs = this.#getDocs(symbol);
    const examples = this.#getTags(symbol, "example");
    const result = { name, docs, examples, bases: [], props: [] };
    const isType =
      ts.isInterfaceDeclaration(declaration) ||
      ts.isTypeAliasDeclaration(declaration);
    if (isType) {
      // The section of the component has them.
      if (name.endsWith("Props")) return null;
      return { ...result, type: this.#getDeclarationText(name, declaration) };
    }
    if (!ts.isFunctionDeclaration(declaration)) return result;
    const props = declaration.parameters[0];
    if (!props?.type) return result;
    return {
      ...result,
      bases: this.#getBases(props.type),
      props: this.#getProps(props),
    };
  }

  #getDeclarationText(
    name: string,
    declaration: ts.InterfaceDeclaration | ts.TypeAliasDeclaration,
  ) {
    const text = oneLine(declaration.getText()).replace(" = | ", " = ");
    if (!ts.isTypeAliasDeclaration(declaration)) return text;
    if (declaration.typeParameters) return text;
    // The reader does not have the value behind `typeof`.
    if (!/\btypeof\b/.test(declaration.type.getText())) return text;
    const type = this.#checker.getTypeAtLocation(declaration);
    const values = getTypeText(this.#checker, type);
    // The text of an object is only its name.
    return values === name ? text : `export type ${name} = ${values};`;
  }

  /**
   * The text of the author, with names such as `ButtonProps`. A type that no
   * component exports is not in the docs, so its content replaces its name,
   * also in a union and in `Exclude`.
   */
  #getPropTypeText(node: ts.TypeNode): string {
    const alias = this.#getPrivateAlias(node);
    if (alias) return this.#getPropTypeText(alias.type);
    if (/\btypeof\b/.test(node.getText()) || this.#hasPrivateAlias(node)) {
      const type = this.#checker.getTypeFromTypeNode(node);
      return getTypeText(this.#checker, type);
    }
    return oneLine(node.getText()).replace(/^\| /, "");
  }

  #hasPrivateAlias(node: ts.Node): boolean {
    if (this.#getPrivateAlias(node)) return true;
    return (
      ts.forEachChild(node, (child) => this.#hasPrivateAlias(child)) === true
    );
  }

  #getPrivateAlias(node: ts.Node) {
    if (!ts.isTypeReferenceNode(node)) return;
    if (node.typeArguments) return;
    const symbol = this.#checker.getSymbolAtLocation(node.typeName);
    if (!symbol) return;
    const { declarations } = this.#resolve(symbol);
    const alias = declarations?.find(ts.isTypeAliasDeclaration);
    if (!alias || this.#isInDocs(alias)) return;
    return alias;
  }

  #isInDocs(declaration: ts.TypeAliasDeclaration) {
    const file = declaration.getSourceFile().fileName;
    // People know the types of React and of other packages.
    if (!isInlinedFile(file)) return true;
    if (basename(dirname(file)) !== "components") return false;
    const flags = ts.getCombinedModifierFlags(declaration);
    return Boolean(flags & ts.ModifierFlags.Export);
  }

  #getProps(parameter: ts.ParameterDeclaration) {
    const type = this.#checker.getTypeAtLocation(parameter);
    const props = type.getProperties().flatMap((symbol): Prop[] => {
      const declaration = symbol.declarations?.[0];
      const file = declaration?.getSourceFile().fileName;
      if (!file || !isInlinedFile(file)) return [];
      const isVariant = !ts.isPropertySignature(declaration);
      const symbolType = this.#checker.getTypeOfSymbolAtLocation(
        symbol,
        parameter,
      );
      const type = isVariant
        ? getTypeText(this.#checker, symbolType)
        : declaration.type && this.#getPropTypeText(declaration.type);
      // The component turns this variant of another one off.
      if (!type) return [];
      return [
        {
          name: symbol.name,
          type,
          docs: oneLine(this.#getDocs(symbol)),
          defaultValue: this.#getTags(symbol, "default").join(),
          file: getStem(file),
          isVariant,
        },
      ];
    });
    // The props of the component first, and then the ones of its styles.
    return [
      ...props.filter((prop) => !prop.isVariant),
      ...props.filter((prop) => prop.isVariant),
    ];
  }

  #getKeys(node: ts.TypeNode) {
    const type = this.#checker.getTypeFromTypeNode(node);
    const members = type.isUnion() ? type.types : [type];
    const keys = members.map((member) =>
      member.isStringLiteral() ? code(member.value) : "",
    );
    return joinWords(keys.filter(Boolean));
  }

  #getBases(node: ts.TypeNode): Base[] {
    if (ts.isIntersectionTypeNode(node)) {
      return node.types.flatMap((type) => this.#getBases(type));
    }
    if (ts.isParenthesizedTypeNode(node)) return this.#getBases(node.type);
    const isReference =
      ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node);
    if (!isReference) return [];
    const nameNode = ts.isTypeReferenceNode(node)
      ? node.typeName
      : node.expression;
    const name = nameNode.getText();
    const [first, second] = node.typeArguments ?? [];
    if (first && second && (name === "Omit" || name === "Pick")) {
      const keys = this.#getKeys(second);
      return this.#getBases(first).map(({ text, component }): Base => {
        if (name === "Omit") {
          return { text: `${text} without ${keys}`, component };
        }
        return { text: text.replace(/^the props/, keys) };
      });
    }
    if (elementPropsPattern.test(name)) {
      const element = /"(\w+)"/.exec(first?.getText() ?? "")?.[1] ?? "div";
      return [{ text: `the props of \`<${element}>\`` }];
    }
    const component = /^ak\.(?<name>\w+)Props$/.exec(name)?.groups?.name;
    if (component) {
      return [
        { text: `the props of \`${component}\` from \`@ariakit/react\`` },
      ];
    }
    const exported = this.#checker.getSymbolAtLocation(nameNode);
    const symbol = exported && this.#resolve(exported);
    const declaration = symbol?.declarations?.[0];
    if (!declaration) return [];
    if (!isInlinedFile(declaration.getSourceFile().fileName)) return [];
    return this.#getOwnBases(name, declaration, node);
  }

  #getOwnBases(
    name: string,
    declaration: ts.Declaration,
    node: ts.TypeNode,
  ): Base[] {
    const file = declaration.getSourceFile();
    const module = this.#checker.getSymbolAtLocation(file);
    const component = name.replace(/Props$/, "");
    const exports = module && this.#checker.getExportsOfModule(module);
    const isComponent = exports?.some(
      (exported) => exported.name === component,
    );
    // The type of the parameter is the one that this describes.
    if (isComponent && !ts.isParameter(node.parent)) {
      const stem = getStem(file.fileName);
      const from = file === node.getSourceFile() ? "" : ` of \`ui/${stem}\``;
      return [
        {
          text: `the props of \`${component}\`${from}`,
          component: `${stem}/${component}`,
        },
      ];
    }
    if (ts.isTypeAliasDeclaration(declaration)) {
      return this.#getBases(declaration.type);
    }
    if (!ts.isInterfaceDeclaration(declaration)) return [];
    const types = declaration.heritageClauses?.flatMap(({ types }) => types);
    return types?.flatMap((type) => this.#getBases(type)) ?? [];
  }
}

function getPropDocs({ name, type, docs, defaultValue }: Prop) {
  const defaultText =
    defaultValue && ` Default: ${code(oneLine(defaultValue))}.`;
  const text = `- \`${name}\` (${code(type)})`;
  return docs ? `${text}: ${docs}${defaultText}` : `${text}${defaultText}`;
}

function getPropKey({ name, type, docs }: Prop) {
  return JSON.stringify([name, type, docs]);
}

interface DocsComponent {
  title: string;
  description: string;
  /** The path of the component file. */
  file: string;
  /** The examples that use it. */
  examples: Array<{ name: Name; use: string }>;
}

/** Returns the names of all variants of each style recipe file. */
function getVariantNames(components: ComponentExport[][]) {
  const names = new Map<string, Set<string>>();
  for (const { props } of components.flat()) {
    for (const { file, name, isVariant } of props) {
      if (!isVariant) continue;
      const fileNames = names.get(file) ?? new Set();
      names.set(file, fileNames.add(name));
    }
  }
  return names;
}

/**
 * Writes the docs of each component: the comments of its exports, their props,
 * and the examples that use it. Variants that come from another component are
 * in the docs of that one, or each text would be many times longer.
 */
export function getComponentDocs(source: string, components: DocsComponent[]) {
  const reader = new ComponentReader(
    source,
    components.map(({ file }) => file),
  );
  const allExports = components.map(({ file }) => reader.read(file));
  const variantNames = getVariantNames(allExports);
  const exportsByName = new Map(
    components.flatMap(({ file }, i) =>
      (allExports[i] ?? []).map((exported) => [
        `${getStem(file)}/${exported.name}`,
        exported,
      ]),
    ),
  );
  const stems = new Set(components.map(({ file }) => getStem(file)));
  // The variants of a component that its own docs have, such as `list/$marker`.
  const documented = new Set(
    allExports.flatMap((exports, i) => {
      const own = getStem(components[i]?.file ?? "");
      const props = exports.flatMap(({ props }) => props);
      const ownProps = props.filter(({ file }) => file === own);
      return ownProps.map(({ name }) => `${own}/${name}`);
    }),
  );

  return components.map((component, i) => {
    const exports = allExports[i] ?? [];
    const own = getStem(component.file);
    const known = new Map<string, string>();
    const shared = new Map<string, Map<string, Prop>>();
    const variantDocs = new Map<string, string>();

    const getVariantDocs = (name: string, props: Prop[]) => {
      const files = Map.groupBy(props, ({ file }) => file);
      const texts = Array.from(files, ([file, variants]) => {
        const name = stems.has(file) ? `ui/${file}` : file;
        const all = variants.length === variantNames.get(file)?.size;
        if (all) return `the ones of \`${name}\``;
        const names = variants.map((variant) => `\`${variant.name}\``);
        return `${joinWords(names)} of \`${name}\``;
      });
      if (!texts.length) return "";
      const text = texts.join("; ");
      const other = variantDocs.get(text);
      if (other) return `Shared variants: the same as \`${other}\`.`;
      variantDocs.set(text, name);
      return `Shared variants: ${text}.`;
    };

    const getSection = (exported: ComponentExport) => {
      const { name, docs, examples, bases, props } = exported;
      // The docs of another component have them already.
      const inherited = new Set(
        bases.flatMap(({ component }) =>
          (exportsByName.get(component ?? "")?.props ?? []).map(getPropKey),
        ),
      );
      const isShared = (prop: Prop) =>
        prop.isVariant && prop.file !== own && !inherited.has(getPropKey(prop));
      const isInherited = (prop: Prop) => !prop.isVariant && prop.file !== own;
      const lines: string[] = [];
      const same = new Map<string, string[]>();
      for (const prop of props) {
        if (isInherited(prop)) continue;
        if (inherited.has(getPropKey(prop))) continue;
        if (isShared(prop)) {
          if (documented.has(`${prop.file}/${prop.name}`)) continue;
          const variants = shared.get(prop.file) ?? new Map<string, Prop>();
          shared.set(prop.file, variants.set(getPropKey(prop), prop));
          continue;
        }
        const key = getPropKey(prop);
        const other = known.get(key);
        if (other) {
          same.set(other, [...(same.get(other) ?? []), `\`${prop.name}\``]);
          continue;
        }
        known.set(key, name);
        lines.push(getPropDocs(prop));
      }
      for (const [other, names] of same) {
        lines.push(`- ${joinWords(names)}: as in \`${other}\`.`);
      }
      return [
        `## ${name}`,
        docs,
        ...examples.map((example) => `\`\`\`tsx\n${example}\n\`\`\``),
        bases.length
          ? `Takes ${bases.map(({ text }) => text).join("; ")}.`
          : "",
        lines.join("\n"),
        getVariantDocs(name, props.filter(isShared)),
      ];
    };

    const sections = exports
      .filter(({ type }) => !type)
      .flatMap((exported) => getSection(exported));
    const types = exports.flatMap(({ type }) => type ?? []);
    const sharedSections = Array.from(shared, ([file, variants]) => {
      const lines = [...variants.values()].map(getPropDocs);
      return `### \`${file}\`\n\n${lines.join("\n")}`;
    });
    const examples = component.examples.map(
      ({ name, use }) => `- \`${name}\`: ${use}`,
    );
    return joinDocs([
      `# ${component.title}`,
      component.description,
      ...sections,
      ...(types.length
        ? ["## Types", `\`\`\`ts\n${types.join("\n")}\n\`\`\``]
        : []),
      ...(sharedSections.length
        ? ["## Shared variants", ...sharedSections]
        : []),
      ...(examples.length ? ["## Examples", examples.join("\n")] : []),
    ]);
  });
}
