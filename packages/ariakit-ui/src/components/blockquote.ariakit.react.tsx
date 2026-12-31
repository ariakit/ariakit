import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import {
  blockquote,
  blockquoteCaption,
  blockquoteFigure,
} from "../styles/blockquote.ts";

export interface BlockquoteProps
  extends ak.RoleProps<"blockquote">, VariantProps<typeof blockquote> {}

/**
 * Renders a section quoted from another source, with a bar on the start side.
 * Put paragraphs inside, or text for a short quote. To name the person or the
 * source, wrap it in a `BlockquoteFigure` with a `BlockquoteCaption`, so the
 * name stays outside the quoted words. Markdown renderers can map the
 * `blockquote` element to it. For a pull quote, which repeats words of the same
 * article, render it as an `aside` inside the `article`.
 * @example
 * <Blockquote>
 *   <p>Make the accessible choice the easy one.</p>
 * </Blockquote>
 * @example
 * <Blockquote lang="de" $marks>
 *   <p>Gutes Lesedesign tritt zurück.</p>
 * </Blockquote>
 */
export function Blockquote(props: BlockquoteProps) {
  const [variantProps, rest] = splitProps(props, blockquote);
  return <ak.Role.blockquote {...blockquote.jsx(variantProps)} {...rest} />;
}

export interface BlockquoteFigureProps
  extends ak.RoleProps<"figure">, VariantProps<typeof blockquoteFigure> {}

/**
 * Renders a `figure` that groups a `Blockquote` with a `BlockquoteCaption`.
 * Frame variants such as `$layer`, `$border`, and `$p` make it a card that
 * holds both.
 * @example
 * <BlockquoteFigure>
 *   <Blockquote>
 *     <p>Make the accessible choice the easy one.</p>
 *   </Blockquote>
 *   <BlockquoteCaption>
 *     Mira Okafor, <cite>Designing Calm Interfaces</cite>
 *   </BlockquoteCaption>
 * </BlockquoteFigure>
 */
export function BlockquoteFigure(props: BlockquoteFigureProps) {
  const [variantProps, rest] = splitProps(props, blockquoteFigure);
  return <ak.Role.figure {...blockquoteFigure.jsx(variantProps)} {...rest} />;
}

export interface BlockquoteCaptionProps
  extends ak.RoleProps<"figcaption">, VariantProps<typeof blockquoteCaption> {}

/**
 * Renders a `figcaption` with the name of the person or the source of a quote,
 * in smaller muted text. Put it after the `Blockquote` in a `BlockquoteFigure`.
 * It lines up with the text of a quote with a bar. Padding on the quote moves
 * only the quote text, so set `$p` on the `BlockquoteFigure` instead. Use
 * `cite` for the title of a work, not for the name of a person.
 * @example
 * <BlockquoteCaption>
 *   Mira Okafor, <cite>Designing Calm Interfaces</cite>
 * </BlockquoteCaption>
 */
export function BlockquoteCaption(props: BlockquoteCaptionProps) {
  const [variantProps, rest] = splitProps(props, blockquoteCaption);
  return (
    <ak.Role.figcaption {...blockquoteCaption.jsx(variantProps)} {...rest} />
  );
}
