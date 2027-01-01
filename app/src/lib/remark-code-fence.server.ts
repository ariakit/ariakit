/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { highlight } from "@ariakit/ui/utils/highlight.server";
import { isObject } from "@ariakit/utils";
import { cx } from "clava";
import { ts } from "ts-morph";
import type {
  CodeFenceFile,
  CodeFenceProps,
} from "#app/components/code-fence.react.tsx";
import type { CodeFenceOptions } from "./code-fence.ts";
import {
  getCodeLabel,
  getInstallCommands,
  parseCodeFence,
} from "./code-fence.ts";
import { getCodeMarks } from "./code-marks.ts";
import { getFileIcon } from "./file-icons.ts";
import { parseCode } from "./source-inline.ts";

interface MdastNode {
  type: string;
  children?: MdastNode[];
  lang?: string | null;
  meta?: string | null;
  value?: string;
  position?: { start: { line: number } };
  name?: string;
  attributes?: object[];
  data?: { estree?: unknown };
}

interface FenceFile {
  path?: string;
}

export interface RemarkCodeFencesOptions {
  /**
   * Returns true for the MDX files whose content renders as direct children of
   * the main body of a shell, such as the content of a recipe page. In these
   * files, each run of top-level text goes in a `Prose`, and each top-level
   * fence goes in a `ShellPopout`, so the code is wider than the text.
   */
  isBodyContent?: (filePath: string) => boolean;
  /**
   * The MDX components that go in a `ShellPopout` of their own at the top level
   * of body content, like a fence. Another plugin can render a fence in one of
   * these, such as the example card of a preview fence. A pattern matches the
   * name of an MDX component element, such as `ExampleCard`.
   */
  popouts?: (string | RegExp)[];
  /**
   * The MDX components that go in a `ShellFeature` of their own at the top
   * level of body content, wider than the popout of a fence. A pattern matches
   * the name of an MDX component element, such as a name with a Figure suffix.
   */
  features?: (string | RegExp)[];
  /**
   * The MDX components that go in a `ShellFull` of their own at the top level
   * of body content, from one edge of main to the other. A pattern matches the
   * name of an MDX component element, such as a name with a Spread suffix.
   */
  spreads?: (string | RegExp)[];
}

interface ParsedFence {
  node: MdastNode;
  code: string;
  options: CodeFenceOptions;
}

const componentModule = "#app/components/code-fence.react.tsx";
const proseModule = "@ariakit/ui/components/prose.ariakit.react";
const shellModule = "@ariakit/ui/components/shell.ariakit.react";

// The local names that the plugin imports its components as.
interface ComponentNames {
  fence: string;
  prose: string;
  popout: string;
  feature: string;
  full: string;
}

// Adds the names that a binding pattern declares, such as `{ a, b: [c] }`.
function addPatternNames(pattern: unknown, names: Set<string>) {
  if (!isObject(pattern)) return;
  if (pattern.type === "Identifier") {
    if (typeof pattern.name !== "string") return;
    names.add(pattern.name);
    return;
  }
  if (pattern.type === "AssignmentPattern") {
    addPatternNames(pattern.left, names);
    return;
  }
  if (pattern.type === "RestElement") {
    addPatternNames(pattern.argument, names);
    return;
  }
  if (pattern.type === "ArrayPattern" && Array.isArray(pattern.elements)) {
    for (const element of pattern.elements) {
      addPatternNames(element, names);
    }
    return;
  }
  if (pattern.type !== "ObjectPattern") return;
  if (!Array.isArray(pattern.properties)) return;
  for (const property of pattern.properties) {
    if (!isObject(property)) continue;
    // A rest property is the pattern itself, and other properties hold theirs
    // in the value, such as `b` in `{ a: b }`.
    addPatternNames(
      property.type === "RestElement" ? property : property.value,
      names,
    );
  }
}

// Adds the names of an ESM declaration, such as the locals of an import or the
// bindings of an exported variable, function, or class.
function addDeclaredNames(statement: unknown, names: Set<string>) {
  if (!isObject(statement)) return;
  if (statement.type === "ImportDeclaration") {
    if (!Array.isArray(statement.specifiers)) return;
    for (const specifier of statement.specifiers) {
      if (!isObject(specifier)) continue;
      addPatternNames(specifier.local, names);
    }
    return;
  }
  if (statement.type !== "ExportNamedDeclaration") return;
  const { declaration } = statement;
  if (!isObject(declaration)) return;
  const declarators = Array.isArray(declaration.declarations)
    ? declaration.declarations
    : [declaration];
  for (const declarator of declarators) {
    if (!isObject(declarator)) continue;
    addPatternNames(declarator.id, names);
  }
}

// Picks local names that the imports and exports of the file don't declare, so
// the generated imports can't declare a binding twice.
function getComponentNames(tree: MdastNode): ComponentNames {
  const declared = new Set<string>();
  for (const node of tree.children ?? []) {
    if (node.type !== "mdxjsEsm") continue;
    const program = node.data?.estree;
    if (!isObject(program)) continue;
    if (!Array.isArray(program.body)) continue;
    for (const statement of program.body) {
      addDeclaredNames(statement, declared);
    }
  }
  const getName = (base: string) => {
    let name = base;
    for (let suffix = 2; declared.has(name); suffix++) {
      name = `${base}${suffix}`;
    }
    return name;
  };
  return {
    fence: getName("CodeFence"),
    prose: getName("CodeFenceProse"),
    popout: getName("CodeFencePopout"),
    feature: getName("CodeFenceFeature"),
    full: getName("CodeFenceFull"),
  };
}

// The estree that MDX needs for `import { Name as Local } from "…"`. Astro
// finds the module of an island in this tree, so the import can't be a string
// alone.
function createImport(name: string, local: string, module: string) {
  const specifier = name === local ? name : `${name} as ${local}`;
  return {
    type: "mdxjsEsm",
    value: `import { ${specifier} } from "${module}";`,
    data: {
      estree: {
        type: "Program",
        sourceType: "module",
        body: [
          {
            type: "ImportDeclaration",
            specifiers: [
              {
                type: "ImportSpecifier",
                imported: { type: "Identifier", name },
                local: { type: "Identifier", name: local },
              },
            ],
            source: { type: "Literal", value: module },
            attributes: [],
          },
        ],
      },
    },
  };
}

function createWrapper(
  name: string,
  className: string,
  children: MdastNode[],
): MdastNode {
  const attributes = className ? [createAttribute("className", className)] : [];
  return { type: "mdxJsxFlowElement", name, attributes, children };
}

// Nodes that MDX reads at the top level of the file, outside the content.
function isModuleNode(node: MdastNode) {
  return node.type === "mdxjsEsm" || node.type === "yaml";
}

interface SplitBodyContentParams {
  tree: MdastNode;
  isPopout: (node: MdastNode) => boolean;
  isFeature: (node: MdastNode) => boolean;
  isSpread: (node: MdastNode) => boolean;
  names: ComponentNames;
}

// Puts each run of text in a Prose in the content column, each fence and popout
// component in a ShellPopout, each feature in a ShellFeature, and each spread
// in a ShellFull. A band around them spaces them with the gap of a Prose, so
// the text keeps the rhythm of one Prose column. It is the first of the two
// band levels that a shell allows, and it spans the widest part, because the
// parts can only use the column lines inside it. Unlike the Code Blocks in
// Prose example, the parts aren't in one Prose, because the figures in the
// bands would take the text of the Prose, such as its line height.
function splitBodyContent({
  tree,
  isPopout,
  isFeature,
  isSpread,
  names,
}: SplitBodyContentParams) {
  let hasPopout = false;
  let hasFeature = false;
  let hasSpread = false;
  const moduleNodes: MdastNode[] = [];
  const parts: MdastNode[] = [];
  let run: MdastNode[] = [];
  const flush = () => {
    if (!run.length) return;
    parts.push(
      createWrapper(names.prose, "[.ui-shell-main-band>&]:col-[content]", run),
    );
    run = [];
  };
  for (const child of tree.children ?? []) {
    if (isModuleNode(child)) {
      moduleNodes.push(child);
    } else if (isPopout(child)) {
      flush();
      hasPopout = true;
      parts.push(createWrapper(names.popout, "", [child]));
    } else if (isFeature(child)) {
      flush();
      hasFeature = true;
      parts.push(createWrapper(names.feature, "", [child]));
    } else if (isSpread(child)) {
      flush();
      hasSpread = true;
      parts.push(createWrapper(names.full, "", [child]));
    } else {
      run.push(child);
    }
  }
  flush();
  const getBand = () => {
    if (hasSpread) return names.full;
    if (hasFeature) return names.feature;
    return names.popout;
  };
  const className = cx(
    "ui-spacing-em gap-y-5 *:ui-prose-box:my-[calc((1.75em-1cap)/2)]",
    // The shell takes a full band at the end of the body for one that touches
    // the footer, and removes the space below it. This one ends with text.
    hasSpread && "pb-(--app-end-space)",
  );
  // Like a box in a Prose, each part that isn't a Prose takes the leading of
  // the text on each side, so a code block sits as far from the text as two
  // paragraphs. The band keeps its own text, which the parts inherit, so the
  // parts measure the leading at the line height of a Prose, 1.75, not at the
  // line height of the band.
  const body = createWrapper(getBand(), className, parts);
  tree.children = [...moduleNodes, body];
  tree.children.unshift(createImport("Prose", names.prose, proseModule));
  // Each band is imported only when the content uses it, as a part or around
  // the parts.
  if (hasPopout || (!hasFeature && !hasSpread)) {
    tree.children.unshift(
      createImport("ShellPopout", names.popout, shellModule),
    );
  }
  if (hasFeature) {
    tree.children.unshift(
      createImport("ShellFeature", names.feature, shellModule),
    );
  }
  if (hasSpread) {
    tree.children.unshift(createImport("ShellFull", names.full, shellModule));
  }
}

// Converts JSON data into an estree expression. Object properties with
// undefined values are left out, as JSON.stringify does.
function toEstree(value: unknown): object {
  if (Array.isArray(value)) {
    return { type: "ArrayExpression", elements: value.map(toEstree) };
  }
  if (value !== null && typeof value === "object") {
    const properties = Object.entries(value).flatMap(([key, item]) => {
      if (item === undefined) return [];
      return {
        type: "Property",
        key: { type: "Literal", value: key },
        value: toEstree(item),
        kind: "init",
        method: false,
        shorthand: false,
        computed: false,
      };
    });
    return { type: "ObjectExpression", properties };
  }
  return { type: "Literal", value };
}

function createAttribute(name: string, value: unknown) {
  if (typeof value === "string") {
    return { type: "mdxJsxAttribute", name, value };
  }
  const expression = toEstree(value);
  return {
    type: "mdxJsxAttribute",
    name,
    value: {
      type: "mdxJsxAttributeValueExpression",
      value: JSON.stringify(value),
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [{ type: "ExpressionStatement", expression }],
        },
      },
    },
  };
}

// The code fence hydrates when it scrolls into view, so its copy button, tabs,
// and expand button work. A page can have dozens of blocks, and most of them
// start out of view.
function createElement(props: CodeFenceProps, name: string): MdastNode {
  const attributes = Object.entries(props).flatMap(([name, value]) => {
    if (value === undefined) return [];
    return createAttribute(name, value);
  });
  return {
    type: "mdxJsxFlowElement",
    name,
    attributes: [
      { type: "mdxJsxAttribute", name: "client:visible", value: null },
      ...attributes,
    ],
    children: [],
  };
}

/**
 * Removes the semicolon after the elements that end a fence. The formatter adds
 * it when another statement comes before them, so the page can't leave it out.
 */
function removeElementSemicolon(code: string, language: string) {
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

function createFile({ code, options }: ParsedFence): CodeFenceFile {
  const { title, language } = options;
  const shownCode = removeElementSemicolon(code, language);
  const marks = getCodeMarks(shownCode, options);
  const { html, text } = highlight(shownCode, language, marks);
  // The scroll area of the code is a tab stop that needs a name, which the
  // title gives. Wrapped code doesn't scroll, so it isn't one.
  const needsLabel = !title && !options.wrap;
  return {
    title,
    icon: title ? getFileIcon(title) : undefined,
    label: needsLabel ? getCodeLabel(language) : undefined,
    html,
    text,
    lineNumbers: options.lineNumbers || undefined,
    wrap: options.wrap || undefined,
    prompt: options.prompt || undefined,
  };
}

function createInstallProps(code: string): CodeFenceProps {
  const commands = getInstallCommands(code) ?? [];
  return {
    kind: "install",
    commands: commands.map(({ packageManager, command }) => ({
      packageManager,
      icon: getFileIcon(packageManager),
      ...highlight(command, "bash"),
    })),
  };
}

/**
 * Renders each fenced code block of an MDX file as an Ariakit UI code block.
 * The info string sets its options, as `parseCodeFence` reads them. Adjacent
 * fences with the `tab` flag join one block with a tab for each fence, and a
 * fence with the `install` flag gets a tab for each package manager. Any
 * mistake in an info string stops the build with its file and line.
 *
 * ````md
 * ```counter.tsx {1} "count" lineNumbers
 * const [count, setCount] = useState(0);
 * ```
 * ````
 */
export function remarkCodeFences({
  isBodyContent,
  popouts = [],
  features = [],
  spreads = [],
}: RemarkCodeFencesOptions = {}) {
  return (tree: MdastNode, file: FenceFile) => {
    // Plain Markdown has no components, so only MDX files get the blocks.
    const filePath = file.path;
    if (!filePath?.endsWith(".mdx")) return;
    const errors: string[] = [];
    const fences = new Set<MdastNode>();
    const names = getComponentNames(tree);

    const report = (node: MdastNode, messages: string[]) => {
      const line = node.position?.start.line ?? 0;
      for (const message of messages) {
        errors.push(`${filePath}:${line}: ${message}`);
      }
    };

    // A fence can be read while looking for the end of a tab group and again as
    // its own block, so each one is parsed and reported once.
    const parsed = new Map<MdastNode, ParsedFence | undefined>();
    const parse = (node: MdastNode) => {
      if (parsed.has(node)) return parsed.get(node);
      const code = node.value ?? "";
      const result = parseCodeFence({ lang: node.lang, meta: node.meta, code });
      const fence = result.errors.length
        ? undefined
        : { node, code, options: result.options };
      report(node, result.errors);
      parsed.set(node, fence);
      return fence;
    };

    const createTabsProps = (group: ParsedFence[], first: MdastNode) => {
      const titles = new Set<string>();
      const maxLines = new Set<number>();
      for (const { node, options } of group) {
        if (options.maxLines != null) {
          maxLines.add(options.maxLines);
        }
        if (!options.title) continue;
        if (titles.has(options.title)) {
          report(node, [
            `The tab group has two ${options.title} tabs. Write text between the fences to start a new group, or rename one.`,
          ]);
        }
        titles.add(options.title);
      }
      if (maxLines.size > 1) {
        report(first, [
          "The tabs of a group set different maxLines. The block has one, so set it on one fence or give each the same value.",
        ]);
      }
      const props: CodeFenceProps = {
        kind: "tabs",
        files: group.map(createFile),
        maxLines: [...maxLines][0],
      };
      return props;
    };

    // Returns the props of the fence at `index` and the number of nodes it
    // replaces, which is more than one for a tab group.
    const transform = (children: MdastNode[], index: number) => {
      const node = children[index];
      if (!node) return;
      const fence = parse(node);
      if (!fence) return;
      if (fence.options.install) {
        return { props: createInstallProps(fence.code), count: 1 };
      }
      if (!fence.options.tab) {
        const { maxLines } = fence.options;
        const props: CodeFenceProps = {
          kind: "code",
          file: createFile(fence),
          maxLines,
        };
        return { props, count: 1 };
      }
      // A group ends at the first node that isn't a tab fence.
      const group = [fence];
      for (let next = index + 1; next < children.length; next++) {
        const sibling = children[next];
        if (sibling?.type !== "code") break;
        const tab = parse(sibling);
        if (!tab?.options.tab) break;
        group.push(tab);
      }
      return { props: createTabsProps(group, node), count: group.length };
    };

    const visit = (parent: MdastNode) => {
      const { children } = parent;
      if (!children) return;
      for (let index = 0; index < children.length; index++) {
        const child = children[index];
        if (!child) continue;
        if (child.type !== "code") {
          visit(child);
          continue;
        }
        const result = transform(children, index);
        if (!result) continue;
        const element = createElement(result.props, names.fence);
        fences.add(element);
        children.splice(index, result.count, element);
      }
    };
    visit(tree);

    if (errors.length) {
      throw new Error(`Fix these code fences:\n${errors.join("\n")}`);
    }
    if (isBodyContent?.(filePath)) {
      const matches = (node: MdastNode, patterns: (string | RegExp)[]) => {
        if (node.type !== "mdxJsxFlowElement") return false;
        const { name } = node;
        if (!name) return false;
        return patterns.some((pattern) => {
          if (typeof pattern === "string") return pattern === name;
          return pattern.test(name);
        });
      };
      splitBodyContent({
        tree,
        isPopout: (node) => fences.has(node) || matches(node, popouts),
        isFeature: (node) => matches(node, features),
        isSpread: (node) => matches(node, spreads),
        names,
      });
    }
    if (!fences.size) return;
    tree.children?.unshift(
      createImport("CodeFence", names.fence, componentModule),
    );
  };
}
