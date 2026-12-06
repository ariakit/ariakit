/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { CalloutType } from "@ariakit/ui/components/callout.ariakit.react";

interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
  position?: { start: { line: number } };
  data?: {
    hName?: string;
    hProperties?: Record<string, string>;
  };
}

interface CalloutFile {
  path?: string;
}

/** The alert types of GitHub, which are the types of the Callout component. */
const calloutTypes = [
  "note",
  "tip",
  "important",
  "warning",
  "caution",
] as const satisfies CalloutType[];

/** Whether a value is an alert type of GitHub, such as `warning`. */
export function isCalloutType(value?: string): value is CalloutType {
  return calloutTypes.some((type) => type === value);
}

// A marker such as [!NOTE] at the start of a line, in any letter case, and the
// rest of the line, which is the title in app pages. A link or emphasis in the
// title can go on to the next source line, so the rest can hold line breaks.
const markerPattern = /^\[!(\w+)\]\s*([\s\S]*)$/;

function getText(node: MdastNode): string {
  if (node.value != null) return node.value;
  return node.children?.map(getText).join("") ?? "";
}

// Whether inline content has more than white space, such as text or an image.
function hasContent(nodes: MdastNode[]) {
  return nodes.some((node) => {
    if (node.type !== "text") return true;
    return !!node.value?.trim();
  });
}

// Splits the inline content of a paragraph at the end of its first line, which
// a line break in a text node or a hard break ends.
function splitFirstLine(children: MdastNode[]) {
  const firstLine: MdastNode[] = [];
  const rest = [...children];
  while (rest.length) {
    const child = rest.shift();
    if (!child) break;
    if (child.type === "break") break;
    const newline = child.type === "text" ? child.value?.indexOf("\n") : -1;
    if (newline == null || newline < 0) {
      firstLine.push(child);
      continue;
    }
    const value = child.value ?? "";
    firstLine.push({ ...child, value: value.slice(0, newline) });
    const after = value.slice(newline + 1);
    if (after) {
      rest.unshift({ ...child, value: after });
    }
    break;
  }
  // The next line can start with the spaces of a lazy continuation.
  const first = rest[0];
  if (first?.type === "text" && first.value != null) {
    const value = first.value.trimStart();
    if (value) {
      rest[0] = { ...first, value };
    } else {
      rest.shift();
    }
  }
  return { firstLine, rest };
}

interface ParsedAlert {
  marker: string;
  type: string;
  title: string;
  rest: MdastNode[];
  hasBody: boolean;
}

// Reads the marker on the first line of a blockquote, as GitHub does: the first
// line must start with the marker as plain text. A marker in a link, such as
// one that a link definition with the same name makes, is not a marker, and
// neither is one that inline code completes, such as [!`NOTE`].
function parseAlert(blockquote: MdastNode): ParsedAlert | undefined {
  const [paragraph, ...blocks] = blockquote.children ?? [];
  if (paragraph?.type !== "paragraph") return;
  const children = paragraph.children ?? [];
  const [first] = children;
  if (first?.type !== "text") return;
  if (!markerPattern.test(first.value?.trimStart() ?? "")) return;
  const { firstLine, rest } = splitFirstLine(children);
  const match = getText({ type: "root", children: firstLine })
    .trim()
    .match(markerPattern);
  if (!match) return;
  const [, name = "", title = ""] = match;
  const marker = `[!${name}]`;
  const hasBody = hasContent(rest) || blocks.length > 0;
  return {
    marker,
    type: name.toLowerCase(),
    // Join the source lines like HTML does, so no-break spaces stay.
    title: title.replace(/[\t\n\r ]+/g, " ").trim(),
    rest,
    hasBody,
  };
}

// The text of inline content as it reads line by line. A hard break ends a
// line, and inline code stands in as a backtick, so alert syntax in inline code
// doesn't start a line with a marker.
function getLineText(node: MdastNode): string {
  if (node.type === "break") return "\n";
  if (node.type === "inlineCode") return "`";
  if (node.value != null) return node.value;
  return node.children?.map(getLineText).join("") ?? "";
}

// Whether a line of text after the first one starts with a marker, such as a
// marker with text before it. Code blocks, inline code, and nested blockquotes
// don't count, so alert syntax in a code sample is no marker.
function hasLaterMarker(blockquote: MdastNode) {
  const blocks = blockquote.children ?? [];
  const paragraphs = blocks.filter((block) => block.type === "paragraph");
  const lines = paragraphs.flatMap((block) => getLineText(block).split("\n"));
  // The first line of the blockquote is in the lines only when a paragraph
  // starts it.
  const firstLine = blocks[0]?.type === "paragraph" ? 1 : 0;
  return lines.slice(firstLine).some((line) => markerPattern.test(line.trim()));
}

/**
 * Renders the GitHub alerts of an MDX file, such as `> [!WARNING]`, as a
 * `callout` element with a `type` property, which the MDX components map to the
 * Callout component. It follows the rules of GitHub, so a readme and a page
 * copied from it look alike: the marker is one of the five types, in any letter
 * case, alone on the first line of a blockquote, and content follows it. App
 * pages can also put a title after the marker, which becomes the `title`
 * property as plain text, without inline formatting. GitHub shows that form as
 * plain text.
 *
 * An alert must be at the top level of the page. Unlike on GitHub, it can also
 * be in a list item, where it renders as a box in the item. Other near misses
 * stay plain blockquotes, as on GitHub, and log a warning, so a typo doesn't
 * hide as literal text: an unknown type, a marker with nothing after it, a
 * marker after the first line, and an alert in another blockquote or in a JSX
 * element. This plugin runs before `remarkCodeFences`, which wraps the top
 * level of some pages in JSX elements.
 *
 * ```md
 * > [!WARNING]
 * > Border widths affect radius math.
 * ```
 */
export function remarkCallouts() {
  return (tree: MdastNode, file: CalloutFile) => {
    // Plain Markdown has no components, so only MDX files get callouts.
    const filePath = file.path;
    if (!filePath?.endsWith(".mdx")) return;

    const warn = (node: MdastNode, message: string) => {
      const line = node.position?.start.line ?? 0;
      console.warn(
        `${filePath}:${line}: ${message} It renders as a blockquote.`,
      );
    };

    const transform = (blockquote: MdastNode, topLevel: boolean) => {
      const alert = parseAlert(blockquote);
      if (!alert) {
        if (hasLaterMarker(blockquote)) {
          warn(blockquote, "An alert marker must be on the first line.");
        }
        return;
      }
      const { marker, type, title, rest, hasBody } = alert;
      if (!isCalloutType(type)) {
        warn(
          blockquote,
          `${marker} is not an alert type. Use one of ${calloutTypes.map((name) => `[!${name.toUpperCase()}]`).join(", ")}.`,
        );
        return;
      }
      if (!topLevel) {
        warn(
          blockquote,
          `The ${marker} alert is inside another element. Put it at the top level of the page or in a list item.`,
        );
        return;
      }
      if (!hasBody && !title) {
        warn(blockquote, `The ${marker} alert needs content after the marker.`);
        return;
      }
      const children = blockquote.children ?? [];
      const [paragraph] = children;
      if (rest.length && paragraph) {
        paragraph.children = rest;
      } else {
        children.shift();
      }
      const properties: Record<string, string> = { type };
      if (title) {
        properties.title = title;
      }
      blockquote.data = {
        ...blockquote.data,
        hName: "callout",
        hProperties: properties,
      };
    };

    // An alert is at the top level when only lists and list items contain it.
    const visit = (parent: MdastNode, topLevel: boolean) => {
      for (const child of parent.children ?? []) {
        if (child.type === "blockquote") {
          transform(child, topLevel);
          visit(child, false);
          continue;
        }
        const container = child.type === "list" || child.type === "listItem";
        visit(child, topLevel && container);
      }
    };
    visit(tree, true);
  };
}
