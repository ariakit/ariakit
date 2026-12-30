import {
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";

export default function Example() {
  return (
    <Prose className="w-[34rem] max-w-full">
      <Heading>Reliability</Heading>
      {/* The epigraph sits at the end side of the column, so it reads as a
          note on the section, not as part of its text. */}
      <BlockquoteFigure className="ms-auto max-w-72 text-end">
        <Blockquote $bar={false} className="italic">
          <p>Simplicity is prerequisite for reliability.</p>
        </Blockquote>
        <BlockquoteCaption>
          Edsger W. Dijkstra,{" "}
          <cite>How do we tell truths that might hurt?</cite>
        </BlockquoteCaption>
      </BlockquoteFigure>
      <p>
        Each feature in this section removes a setting rather than adding one.
        Fewer settings mean fewer states to test, and fewer ways for a page to
        break.
      </p>
    </Prose>
  );
}
