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
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { remarkCallouts } from "./remark-callout.ts";

interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
  data?: { hName?: string; hProperties?: Record<string, string> };
}

interface Quote {
  element: string;
  properties?: Record<string, string>;
  blocks: string[];
}

let warnings: string[] = [];

beforeEach(() => {
  warnings = [];
  vi.spyOn(console, "warn").mockImplementation((message: string) => {
    warnings.push(message);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function getText(node: MdastNode): string {
  if (node.value != null) return node.value;
  return node.children?.map(getText).join("") ?? "";
}

// Lists each blockquote in document order, with the element that it renders,
// its properties, and the type and text of each block in it.
function getQuotes(tree: MdastNode) {
  const quotes: Quote[] = [];
  const visit = (node: MdastNode) => {
    if (node.type === "blockquote") {
      quotes.push({
        element: node.data?.hName ?? "blockquote",
        properties: node.data?.hProperties,
        blocks: (node.children ?? []).map(
          (block) => `${block.type}: ${getText(block)}`,
        ),
      });
    }
    node.children?.forEach(visit);
  };
  visit(tree);
  return quotes;
}

// Compiles the MDX through the processor that the app uses for content, and
// returns the compiled code and the Markdown tree after the plugin.
async function compile(source: string, filePath = "/app/page.mdx") {
  let tree: MdastNode = { type: "root" };
  const capture = () => (root: MdastNode) => {
    tree = root;
  };
  const processor = unified({ remarkPlugins: [remarkCallouts, capture] });
  const renderer = await processor.createMdxRenderer?.({}, { optimize: false });
  if (!renderer) {
    throw new Error("The processor renders no MDX");
  }
  const { code } = await renderer.process(source, filePath, {});
  return { code, quotes: getQuotes(tree) };
}

test("renders an alert as a callout element with its type", async () => {
  const { code, quotes } = await compile("> [!NOTE]\n> Useful information.");
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "note" },
      blocks: ["paragraph: Useful information."],
    },
  ]);
  expect(code).toContain("_components.callout");
  expect(code).toContain('type: "note"');
  expect(warnings).toEqual([]);
});

test("reads the marker in any letter case", async () => {
  const { quotes } = await compile(
    "> [!tip]\n> Lowercase.\n\n> [!Warning]\n> Mixed.",
  );
  expect(quotes.map((quote) => quote.properties)).toEqual([
    { type: "tip" },
    { type: "warning" },
  ]);
});

test("keeps the body after a blank line or a hard break", async () => {
  const { quotes } = await compile(
    "> [!NOTE]\n>\n> Blank line.\n\n> [!NOTE]\\\n> Backslash.\n\n> [!NOTE]  \n> Spaces.",
  );
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "note" },
      blocks: ["paragraph: Blank line."],
    },
    {
      element: "callout",
      properties: { type: "note" },
      blocks: ["paragraph: Backslash."],
    },
    {
      element: "callout",
      properties: { type: "note" },
      blocks: ["paragraph: Spaces."],
    },
  ]);
});

test("keeps a lazy line after the marker in the body", async () => {
  const { quotes } = await compile("> [!NOTE]\nLazy line.");
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "note" },
      blocks: ["paragraph: Lazy line."],
    },
  ]);
});

test("keeps lists, code blocks, and headings in the body", async () => {
  const { quotes } = await compile(
    "> [!TIP]\n> ## Install\n> Run it:\n>\n> ```sh\n> npm install\n> ```\n>\n> - One\n> - Two",
  );
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "tip" },
      blocks: [
        "heading: Install",
        "paragraph: Run it:",
        "code: npm install",
        "list: OneTwo",
      ],
    },
  ]);
});

// GitHub matches the rendered text, where an escaped bracket is plain text.
test("reads an escaped marker as a marker", async () => {
  const { quotes } = await compile("> \\[!NOTE]\n> Escaped.");
  expect(quotes[0]?.properties).toEqual({ type: "note" });
});

// A link definition turns the marker into a link, so GitHub doesn't read it.
test("leaves a marker that a link definition makes a link", async () => {
  const { quotes } = await compile(
    "[!note]: https://example.com\n\n> [!NOTE]\n> Linked.",
  );
  expect(quotes).toEqual([
    {
      element: "blockquote",
      properties: undefined,
      blocks: ["paragraph: !NOTE\nLinked."],
    },
  ]);
  expect(warnings).toEqual([]);
});

// GitHub reads the marker only as plain text, so another node can't complete
// it.
test("leaves a marker that inline code completes", async () => {
  const { quotes } = await compile("> [!`NOTE`]\n> Body.");
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([]);
});

test("reads a title after the marker", async () => {
  const { quotes } = await compile(
    "> [!WARNING] Do not use `role` selectors\n> Use a class instead.",
  );
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "warning", title: "Do not use role selectors" },
      blocks: ["paragraph: Use a class instead."],
    },
  ]);
});

test("reads a title whose link goes on to the next line", async () => {
  const { quotes } = await compile(
    "> [!NOTE] See [the\n> docs](https://example.com)\n> Body.",
  );
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "note", title: "See the docs" },
      blocks: ["paragraph: Body."],
    },
  ]);
});

test("keeps the no-break spaces of a title", async () => {
  const { quotes } = await compile("> [!NOTE] Requires React&nbsp;18\n> Body.");
  expect(quotes[0]?.properties).toEqual({
    type: "note",
    title: "Requires React\u00a018",
  });
});

test("renders a title without a body", async () => {
  const { quotes } = await compile("> [!NOTE] Saved automatically");
  expect(quotes).toEqual([
    {
      element: "callout",
      properties: { type: "note", title: "Saved automatically" },
      blocks: [],
    },
  ]);
});

test("passes the title to the callout component as a prop", async () => {
  const { code } = await compile("> [!WARNING] My title\n> Body.");
  expect(code).toContain('title: "My title"');
});

test("renders an alert in a list item as a callout", async () => {
  const { quotes } = await compile(
    "1. Install the package.\n\n   > [!WARNING]\n   > Run it in the root.\n\n   - Nested item\n\n     > [!TIP]\n     > Also in a nested list.",
  );
  expect(quotes.map((quote) => quote.element)).toEqual(["callout", "callout"]);
  expect(warnings).toEqual([]);
});

test("leaves an unknown type as a blockquote and warns", async () => {
  const { quotes } = await compile("> [!DANGER]\n> Body.");
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([
    "/app/page.mdx:1: [!DANGER] is not an alert type. Use one of [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]. It renders as a blockquote.",
  ]);
});

test("leaves a marker without content as a blockquote and warns", async () => {
  const { quotes } = await compile("Text\n\n> [!TIP]");
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([
    "/app/page.mdx:3: The [!TIP] alert needs content after the marker. It renders as a blockquote.",
  ]);
});

test("leaves a marker after the first line as a blockquote and warns", async () => {
  const { quotes } = await compile(
    "> Text\n> [!NOTE]\n> Body.\n\n> Text\n>\n> [!NOTE]\n> Body.",
  );
  expect(quotes.map((quote) => quote.element)).toEqual([
    "blockquote",
    "blockquote",
  ]);
  expect(warnings).toEqual([
    "/app/page.mdx:1: An alert marker must be on the first line. It renders as a blockquote.",
    "/app/page.mdx:5: An alert marker must be on the first line. It renders as a blockquote.",
  ]);
});

test("doesn't read alert syntax in a code sample as a marker", async () => {
  const { quotes } = await compile(
    "> Write an alert like this:\n>\n> ```md\n> [!NOTE]\n> Body.\n> ```",
  );
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([]);
});

test("doesn't read alert syntax in inline code as a marker", async () => {
  const { quotes } = await compile(
    "> Write an alert like this:\n> `[!NOTE]` starts a note.",
  );
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([]);
});

test("warns about a marker after a hard break", async () => {
  const { quotes } = await compile(
    "> Some text\\\n> [!NOTE]\n> Body.\n\n> Some text  \n> [!NOTE]\n> Body.",
  );
  expect(quotes.map((quote) => quote.element)).toEqual([
    "blockquote",
    "blockquote",
  ]);
  expect(warnings).toEqual([
    "/app/page.mdx:1: An alert marker must be on the first line. It renders as a blockquote.",
    "/app/page.mdx:5: An alert marker must be on the first line. It renders as a blockquote.",
  ]);
});

test("warns about a marker after a code block on the first line", async () => {
  const { quotes } = await compile(
    "> ```md\n> code\n> ```\n>\n> [!NOTE]\n> Body.",
  );
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([
    "/app/page.mdx:1: An alert marker must be on the first line. It renders as a blockquote.",
  ]);
});

test("leaves an alert in a blockquote or a JSX element and warns", async () => {
  const { quotes } = await compile(
    "> Text\n>\n> > [!NOTE]\n> > In a blockquote.\n\n<div>\n\n> [!NOTE]\n> In a JSX element.\n\n</div>",
  );
  expect(quotes.map((quote) => quote.element)).toEqual([
    "blockquote",
    "blockquote",
    "blockquote",
  ]);
  expect(warnings).toEqual([
    "/app/page.mdx:3: The [!NOTE] alert is inside another element. Put it at the top level of the page or in a list item. It renders as a blockquote.",
    "/app/page.mdx:8: The [!NOTE] alert is inside another element. Put it at the top level of the page or in a list item. It renders as a blockquote.",
  ]);
});

test("leaves blockquotes without a marker alone", async () => {
  const { quotes } = await compile("> A quote.\n> Still the quote.");
  expect(quotes[0]?.element).toBe("blockquote");
  expect(warnings).toEqual([]);
});

test("leaves alerts in plain Markdown files alone", async () => {
  const { quotes } = await compile("> [!NOTE]\n> Body.", "/app/page.md");
  expect(quotes[0]?.element).toBe("blockquote");
});
