/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { dirname } from "node:path";
import { invariant, isObject } from "@ariakit/utils";
import { unified } from "@astrojs/markdown-remark";
import { isInDirectory } from "./path.ts";
import type { ResolvedPreviewRoot } from "./preview-discovery.ts";
import {
  getPreviewIdFromDir,
  resolvePreviewModuleFile,
} from "./preview-discovery.ts";

interface MdxAttribute {
  type: string;
  name?: string;
  value?: unknown;
}

interface MdxNode {
  type: string;
  name?: string | null;
  attributes?: MdxAttribute[];
  children?: MdxNode[];
  data?: { estree?: unknown };
}

interface GalleryFile {
  path?: string;
  data: { astro?: { frontmatter?: Record<string, unknown> } };
}

export interface RemarkGalleryExamplesOptions {
  roots: ResolvedPreviewRoot[];
  /** The directory that the `#app/*` imports point to. */
  srcDir: string;
  /**
   * Whether the checkout has the examples that need Ariakit Plus. Without them,
   * a gallery leaves out their cards.
   */
  hasPlus: boolean;
}

// Returns the statements of the ESM or expression that MDX parsed.
function getStatements(node: { data?: { estree?: unknown } }) {
  const program = node.data?.estree;
  if (!isObject(program)) return [];
  if (!Array.isArray(program.body)) return [];
  return program.body.filter(isObject);
}

// Maps the local names of the imports in the gallery to their modules, such as
// `s1` to `./shortcuts/preview.astro`.
function getImports(nodes: MdxNode[]) {
  const imports = new Map<string, string>();
  for (const node of nodes) {
    if (node.type !== "mdxjsEsm") continue;
    for (const statement of getStatements(node)) {
      if (statement.type !== "ImportDeclaration") continue;
      if (!isObject(statement.source)) continue;
      const module = statement.source.value;
      if (typeof module !== "string") continue;
      if (!Array.isArray(statement.specifiers)) continue;
      for (const specifier of statement.specifiers) {
        if (!isObject(specifier)) continue;
        if (!isObject(specifier.local)) continue;
        const { name } = specifier.local;
        if (typeof name !== "string") continue;
        imports.set(name, module);
      }
    }
  }
  return imports;
}

// Takes out the imports from modules that aren't there.
function removeImports(nodes: MdxNode[], modules: Set<string>) {
  for (const { type, data } of nodes) {
    if (type !== "mdxjsEsm") continue;
    if (!isObject(data?.estree)) continue;
    data.estree.body = getStatements({ data }).filter((statement) => {
      if (statement.type !== "ImportDeclaration") return true;
      if (!isObject(statement.source)) return true;
      const module = statement.source.value;
      return typeof module !== "string" || !modules.has(module);
    });
  }
}

// Returns the identifier in the `source` expression of a card, such as `s1`.
function getSourceName(attribute: MdxAttribute) {
  if (!isObject(attribute.value)) return;
  const [statement] = getStatements(attribute.value);
  const expression = statement?.expression;
  if (!isObject(expression)) return;
  if (expression.type !== "Identifier") return;
  if (typeof expression.name !== "string") return;
  return expression.name;
}

/**
 * Lists the preview ids of the cards in each `gallery.mdx` file, in page order,
 * as the `examples` field of its remark plugin frontmatter, and gives each card
 * a `gallery` prop. The page can then list the examples in the table of
 * contents before the gallery renders.
 *
 * A card in a `PreviewGrid` is a tile of the grid: it gets a `tile` prop, and
 * its preview id goes in the `tileExamples` field. A card with the
 * `col-span-full` class goes in the `wideExamples` field. The page places the
 * tiles in the grid from these fields, so the grid needs no script.
 *
 * A card of an example that needs Ariakit Plus leaves the gallery, with its
 * import, in a checkout that doesn't have these examples.
 *
 * A card source resolves like the `?source` modules do: to the preview id of
 * the folder of the imported module, or to the route of a Next.js page.
 */
export function remarkGalleryExamples({
  roots,
  srcDir,
  hasPlus,
}: RemarkGalleryExamplesOptions) {
  const plusRoots = roots.filter((root) => root.plus);
  return (tree: MdxNode, file: GalleryFile) => {
    const filePath = file.path;
    // Paths can use backslashes on Windows.
    if (filePath?.split(/[/\\]/).pop() !== "gallery.mdx") return;
    const imports = getImports(tree.children ?? []);
    const missingModules = new Set(
      Array.from(imports.values()).filter((module) => {
        if (hasPlus) return false;
        const file = resolvePreviewModuleFile(module, filePath, srcDir);
        return !!file && plusRoots.some(({ dir }) => isInDirectory(file, dir));
      }),
    );
    removeImports(tree.children ?? [], missingModules);

    const getPreviewId = (name: string) => {
      const module = imports.get(name);
      if (!module) return;
      const nextjsPage = module.match(/^nextjs\/pages\/([^?]+)/)?.[1];
      if (nextjsPage) return nextjsPage;
      const moduleFile = resolvePreviewModuleFile(module, filePath, srcDir);
      if (!moduleFile) return;
      return getPreviewIdFromDir(roots, dirname(moduleFile));
    };

    const examples: string[] = [];
    const tileExamples: string[] = [];
    const wideExamples: string[] = [];
    const isMissing = (node: MdxNode) => {
      if (node.name !== "PreviewCard") return false;
      const source = node.attributes?.find(({ name }) => name === "source");
      const module = imports.get((source && getSourceName(source)) ?? "");
      return !!module && missingModules.has(module);
    };
    const visit = (node: MdxNode, grid = false) => {
      if (node.children) {
        node.children = node.children.filter((child) => !isMissing(child));
      }
      const element = node.type === "mdxJsxFlowElement";
      if (element && node.name === "PreviewCard") {
        const attributes = node.attributes ?? [];
        const source = attributes.find((attribute) => {
          return attribute.name === "source";
        });
        const name = source && getSourceName(source);
        if (!name) {
          throw new Error(
            `A gallery card needs a source import in ${filePath}`,
          );
        }
        const previewId = getPreviewId(name);
        if (!previewId) {
          throw new Error(`Cannot find the preview of ${name} in ${filePath}`);
        }
        examples.push(previewId);
        const className = attributes.find((attribute) => {
          return attribute.name === "class";
        })?.value;
        if (
          typeof className === "string" &&
          className.split(/\s+/).includes("col-span-full")
        ) {
          wideExamples.push(previewId);
        }
        attributes.push({
          type: "mdxJsxAttribute",
          name: "gallery",
          value: null,
        });
        if (grid) {
          tileExamples.push(previewId);
          attributes.push({
            type: "mdxJsxAttribute",
            name: "tile",
            value: null,
          });
        }
      }
      const inGrid = grid || (element && node.name === "PreviewGrid");
      for (const child of node.children ?? []) {
        visit(child, inGrid);
      }
    };
    visit(tree);

    file.data.astro ??= {};
    file.data.astro.frontmatter = {
      ...file.data.astro.frontmatter,
      examples,
      tileExamples,
      wideExamples,
    };
  };
}

/**
 * Reads the fields that `remarkGalleryExamples` adds to a gallery, without its
 * cards. A page that only counts the examples must not load all of them.
 */
export async function readGalleryFields(
  content: string,
  filePath: string,
  options: RemarkGalleryExamplesOptions,
) {
  let fields: Record<string, unknown> | undefined;
  const readFields = () => (_tree: MdxNode, file: GalleryFile) => {
    fields = file.data.astro?.frontmatter;
  };
  const processor = unified({
    remarkPlugins: [[remarkGalleryExamples, options], readFields],
  });
  const renderer = await processor.createMdxRenderer?.({}, { optimize: false });
  invariant(renderer, "The processor renders no MDX");
  await renderer.process(content, filePath, {});
  return fields;
}
