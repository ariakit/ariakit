/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { unified } from "@astrojs/markdown-remark";
import type { Element, Root } from "hast";
import { expect, test } from "vitest";
import { decodeBase64 } from "./base64.ts";
import { rehypeHtmlComponents, rehypePreviousCode } from "./rehype.ts";

// Compiles the MDX through the processor that the app uses for content.
async function compileMdx(source: string) {
  const processor = unified({ rehypePlugins: [rehypeHtmlComponents] });
  const renderer = await processor.createMdxRenderer?.({}, { optimize: false });
  if (!renderer) {
    throw new Error("The processor renders no MDX");
  }
  const { code } = await renderer.process(source, "test.mdx", {});
  return code;
}

test("rehypeHtmlComponents maps HTML written as JSX", async () => {
  const code = await compileMdx('Press <kbd title="Search">K</kbd> now');
  expect(code).toContain("_components.kbd");
});

test("rehypeHtmlComponents maps inline code from Markdown and JSX", async () => {
  await expect(compileMdx("Run `one`")).resolves.toContain("_components.code");
  await expect(compileMdx("Run <code>two</code>")).resolves.toContain(
    "_components.code",
  );
});

test("rehypeHtmlComponents keeps the code of a block native", async () => {
  const fenced = await compileMdx("```js\nvalue\n```");
  expect(fenced).toContain("_components.pre");
  expect(fenced).not.toContain("_components.code");
  const jsx = await compileMdx("<pre><code>value</code></pre>");
  expect(jsx).not.toContain("_components.code");
});

function createCodeBlock(code: string, metastring?: string): Element {
  return {
    type: "element",
    tagName: "pre",
    properties: {},
    children: [
      {
        type: "element",
        tagName: "code",
        properties: { metastring },
        children: [{ type: "text", value: code }],
      },
    ],
  };
}

test("rehypePreviousCode encodes Unicode code blocks", () => {
  const previousCode = "const label = 'Before'; // Move → next";
  const nextCode = "const label = 'After';";
  const beforeBlock = createCodeBlock(previousCode, "previousCode");
  const afterBlock = createCodeBlock(nextCode);
  const tree: Root = {
    type: "root",
    children: [beforeBlock, afterBlock],
  };

  rehypePreviousCode()(tree);

  expect(tree.children).toEqual([afterBlock]);

  const codeNode = afterBlock.children[0];
  expect(codeNode?.type).toBe("element");
  if (codeNode?.type !== "element") return;

  const encodedPreviousCode = codeNode.properties.previousCode;
  expect(typeof encodedPreviousCode).toBe("string");
  if (typeof encodedPreviousCode !== "string") return;

  expect(decodeBase64(encodedPreviousCode)).toBe(previousCode);
});
