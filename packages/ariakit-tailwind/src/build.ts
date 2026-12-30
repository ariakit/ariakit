import { writeFileSync } from "node:fs";
import { input } from "./input.ts";
import type {
  AtRule,
  CustomProperty,
  CustomVariant,
  Rule,
  Var,
} from "./lib.ts";
import { AtRuleName, Type } from "./lib.ts";
import { minifyValue } from "./minify.ts";

type BlockChild = AtRule["children"][number];
type DeclarationNode = Extract<BlockChild, { type: Type["Declaration"] }>;
type OutputNode = CustomProperty | CustomVariant | BlockChild | Var;
type RenderableOutputNode = Exclude<OutputNode, Var>;
type IdentifierType = Type["Var"] | Type["CustomProperty"];

const INDENT = "  ";

function getIndent(depth: number) {
  return INDENT.repeat(depth);
}

function quotePropertySyntax(syntax: string) {
  const isQuotedWithDouble = syntax.startsWith('"') && syntax.endsWith('"');
  const isQuotedWithSingle = syntax.startsWith("'") && syntax.endsWith("'");
  if (isQuotedWithDouble || isQuotedWithSingle) {
    return syntax;
  }
  return JSON.stringify(syntax);
}

function toCssProperty(property: string) {
  if (property.startsWith("--")) {
    return property;
  }

  const cssProperty = property.replace(/[A-Z]/g, (character) => {
    return `-${character.toLowerCase()}`;
  });

  if (/^ms[A-Z]/.test(property)) {
    return `-${cssProperty}`;
  }

  return cssProperty;
}

function renderDeclaration(declaration: DeclarationNode, depth: number) {
  const indentation = getIndent(depth);
  if (declaration.property.startsWith("@")) {
    if (declaration.value == null || declaration.value === "") {
      return `${indentation}${declaration.property};`;
    }
    return `${indentation}${declaration.property} ${declaration.value};`;
  }
  if (declaration.value == null) {
    throw new Error(
      `Cannot render declaration "${declaration.property}" without a value.`,
    );
  }
  const property = toCssProperty(declaration.property);
  const value = property.startsWith("--")
    ? minifyValue(`${declaration.value}`)
    : declaration.value;
  return `${indentation}${property}: ${value};`;
}

function renderBlock(
  header: string,
  children: BlockChild[],
  depth: number,
): string {
  const indentation = getIndent(depth);
  if (!children.length) {
    return `${indentation}${header} {}`;
  }
  const renderedChildren = children
    .map((child) => renderBlockChild(child, depth + 1))
    .join("\n");
  return `${indentation}${header} {\n${renderedChildren}\n${indentation}}`;
}

function renderCustomProperty(property: CustomProperty, depth: number) {
  if (property.initial === "") {
    throw new Error(`Empty initial value for ${property.ident}`);
  }
  const indentation = getIndent(depth);
  const nextIndentation = getIndent(depth + 1);
  const lines = [
    `${indentation}@property ${property.ident} {`,
    `${nextIndentation}syntax: ${quotePropertySyntax(property.syntax)};`,
    `${nextIndentation}inherits: ${property.inherits};`,
  ];
  if (property.initial != null) {
    const initial = minifyValue(`${property.initial}`);
    lines.push(`${nextIndentation}initial-value: ${initial};`);
  }
  lines.push(`${indentation}}`);
  return lines.join("\n");
}

function renderAtRule(rule: AtRule, depth: number) {
  const params = rule.params ? ` ${rule.params}` : "";
  const atRuleHeader = `@${rule.name}${params}`;
  if (!rule.children.length) {
    return `${getIndent(depth)}${atRuleHeader};`;
  }
  return renderBlock(atRuleHeader, rule.children, depth);
}

function renderRule(rule: Rule, depth: number) {
  return renderBlock(rule.selector, rule.children, depth);
}

function renderCustomVariant(variant: CustomVariant, depth: number) {
  return renderBlock(
    `@${variant.type} ${variant.name}`,
    variant.children,
    depth,
  );
}

function renderBlockChild(child: BlockChild, depth: number) {
  switch (child.type) {
    case Type.Declaration:
      return renderDeclaration(child, depth);
    case Type.CustomProperty:
      return renderCustomProperty(child, depth);
    case Type.Rule:
      return renderRule(child, depth);
    case Type.AtRule:
      return renderAtRule(child, depth);
    default:
      return assertNever(child);
  }
}

function renderNode(node: RenderableOutputNode, depth: number): string {
  switch (node.type) {
    case Type.CustomProperty:
      return renderCustomProperty(node, depth);
    case Type.CustomVariant:
      return renderCustomVariant(node, depth);
    case Type.Declaration:
    case Type.Rule:
    case Type.AtRule:
      return renderBlockChild(node, depth);
    default:
      return assertNever(node);
  }
}

function isRenderableOutputNode(
  node: OutputNode,
): node is RenderableOutputNode {
  return node.type !== Type.Var;
}

function assertNever(value: never): never {
  throw new Error(`Unsupported node type: ${JSON.stringify(value)}`);
}

function collectIdentifierTypes(nodes: OutputNode[]) {
  const identifierTypes = new Map<string, IdentifierType[]>();

  const addIdentifierType = (ident: string, type: IdentifierType) => {
    const existingTypes = identifierTypes.get(ident);
    if (existingTypes) {
      existingTypes.push(type);
      return;
    }
    identifierTypes.set(ident, [type]);
  };

  const visitBlockChild = (child: BlockChild) => {
    switch (child.type) {
      case Type.CustomProperty:
        addIdentifierType(child.ident, child.type);
        return;
      case Type.Rule:
      case Type.AtRule:
        for (const nestedChild of child.children) {
          visitBlockChild(nestedChild);
        }
        return;
      case Type.Declaration:
        return;
      default:
        return assertNever(child);
    }
  };

  const visitNode = (node: OutputNode) => {
    switch (node.type) {
      case Type.Var:
      case Type.CustomProperty:
        addIdentifierType(node.ident, node.type);
        return;
      case Type.CustomVariant:
        for (const child of node.children) {
          visitBlockChild(child);
        }
        return;
      case Type.Declaration:
      case Type.Rule:
      case Type.AtRule:
        visitBlockChild(node);
        return;
      default:
        return assertNever(node);
    }
  };

  for (const node of nodes) {
    visitNode(node);
  }

  return identifierTypes;
}

function assertUniqueIdentifiers(nodes: OutputNode[]) {
  const identifierTypes = collectIdentifierTypes(nodes);
  const duplicates: string[] = [];

  for (const [ident, types] of identifierTypes) {
    if (types.length < 2) continue;

    const typeCounts = new Map<IdentifierType, number>();
    for (const type of types) {
      const count = typeCounts.get(type) ?? 0;
      typeCounts.set(type, count + 1);
    }

    const summary = Array.from(typeCounts.entries())
      .map(([type, count]) => `${type}: ${count}`)
      .join(", ");
    duplicates.push(`${ident} (${summary})`);
  }

  if (!duplicates.length) {
    return;
  }

  const formattedDuplicates = duplicates.sort().map((duplicate) => {
    return `- ${duplicate}`;
  });
  throw new Error(
    [
      "Duplicate identifiers found across props and vars:",
      ...formattedDuplicates,
    ].join("\n"),
  );
}

function isColorMixSupportsRule(node: BlockChild) {
  if (node.type !== Type.AtRule) return false;
  if (node.name !== AtRuleName.Supports) return false;
  return node.params?.includes("color-mix(") ?? false;
}

/**
 * Fails when a utility has a declaration that uses color-mix() outside an
 * @supports rule for it. Tailwind can add a fallback copy of that declaration
 * to each compiled variant, and no browser test detects the larger output.
 */
function assertColorMixSupport(nodes: OutputNode[]) {
  const unsupported: string[] = [];

  const visit = (children: BlockChild[], owner: string) => {
    for (const child of children) {
      if (child.type === Type.Declaration) {
        if (typeof child.value !== "string") continue;
        if (!child.value.includes("color-mix(")) continue;
        unsupported.push(`- ${child.property} in ${owner}`);
        continue;
      }
      if (child.type === Type.CustomProperty) continue;
      if (isColorMixSupportsRule(child)) continue;
      visit(child.children, owner);
    }
  };

  for (const node of nodes) {
    if (node.type !== Type.AtRule) continue;
    if (node.name !== AtRuleName.Utility) continue;
    visit(node.children, `@utility ${node.params}`);
  }

  if (!unsupported.length) {
    return;
  }
  throw new Error(
    [
      "Declarations with color-mix() must be inside withColorMixSupport():",
      ...unsupported,
    ].join("\n"),
  );
}

export function output(nodes: OutputNode[] = input) {
  assertUniqueIdentifiers(nodes);
  assertColorMixSupport(nodes);
  const css = nodes
    .filter(isRenderableOutputNode)
    .map((node) => renderNode(node, 0))
    .join("\n\n")
    .trim();
  return `${css}\n`;
}

export function build() {
  const css = output();
  writeFileSync(new URL("./output.css", import.meta.url), css);
}

build();
console.log("Generated output.css");
