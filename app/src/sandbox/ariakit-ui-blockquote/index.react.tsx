/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

export default function BlockquoteExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Paragraphs and a nested quote"
        description="Paragraphs and a nested quote inside a quote are spaced like a prose column, and each quote draws its own bar."
        code={`
          <Blockquote>
            <p>…</p>
            <p>…</p>
            <Blockquote>
              <p>…</p>
            </Blockquote>
          </Blockquote>
        `}
      >
        <Blockquote>
          <p>The menu fix is ready for review.</p>
          <p>It also covers nested submenus.</p>
          <Blockquote>
            <p>Can we ship it this week?</p>
          </Blockquote>
        </Blockquote>
      </Example>
      <Example
        title="Text without paragraphs"
        description="Text and inline elements directly inside the quote flow like a paragraph, on one line. Inline boxes, such as a plain key, keep the height of the line."
        code={`
          <Blockquote>
            Press <Kbd $kind="keycap">Esc</Kbd> or <Kbd>⌘.</Kbd> to close
            the <em>dialog</em>.
          </Blockquote>
        `}
      >
        <Blockquote>
          Press <Kbd $kind="keycap">Esc</Kbd> or <Kbd>⌘.</Kbd> to close the{" "}
          <em>dialog</em>.
        </Blockquote>
      </Example>
      <Example
        title="Right-to-left"
        description="In right-to-left text, the bar and the hanging mark move to the right, and the caption lines up with the text of the quote. A darker raw bar keeps the bar visible in the screenshots."
        code={`
          <BlockquoteFigure dir="rtl" lang="ar">
            <Blockquote $marks $edgeRaw $edgeDarken={40}>
              <p>…</p>
            </Blockquote>
            <BlockquoteCaption>…</BlockquoteCaption>
          </BlockquoteFigure>
        `}
      >
        <BlockquoteFigure dir="rtl" lang="ar">
          <Blockquote $marks $edgeRaw $edgeDarken={40}>
            <p>التصميم الجيد للقراءة يفسح المجال للكلمات.</p>
          </Blockquote>
          <BlockquoteCaption>
            مها الحسن، <cite>ملاحظات التصميم</cite>
          </BlockquoteCaption>
        </BlockquoteFigure>
      </Example>
      <Example
        title="Raw edge"
        description="$edgeRaw clears the default edge weight, so a darkened neutral bar is solid."
        code={`
          <Blockquote $edgeRaw $edgeDarken={40}>
            <p>…</p>
          </Blockquote>
        `}
      >
        <Blockquote $edgeRaw $edgeDarken={40}>
          <p>The bar keeps its full color.</p>
        </Blockquote>
      </Example>
      <Example
        title="Parent text color"
        description="A figure and a quote without a surface keep the text color of their parent, as a paragraph does. Here, the parent sets brand text."
        code={`
          <Text $text="brand" render={<div />}>
            <BlockquoteFigure>
              <Blockquote>
                <p>…</p>
              </Blockquote>
            </BlockquoteFigure>
          </Text>
        `}
      >
        <Text $text="brand" render={<div />}>
          <BlockquoteFigure>
            <Blockquote>
              <p>The quote takes the brand text of its parent.</p>
            </Blockquote>
          </BlockquoteFigure>
        </Text>
      </Example>
    </ExampleGrid>
  );
}
