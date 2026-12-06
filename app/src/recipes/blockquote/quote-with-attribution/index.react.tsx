import {
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";

export default function Example() {
  return (
    <Prose className="w-[34rem] max-w-full">
      <p>
        Most guides about interface writing agree on one point, and one book
        puts it well:
      </p>
      {/* The caption is outside the blockquote, so the name is not read as
          part of the quoted words. */}
      <BlockquoteFigure>
        <Blockquote>
          <p>
            A calm interface tells people what happened, what they can do next,
            and nothing else.
          </p>
          <p>
            Every extra sentence is a decision that someone has to make before
            they can go on.
          </p>
        </Blockquote>
        <BlockquoteCaption>
          Mira Okafor, <cite>Designing Calm Interfaces</cite>
        </BlockquoteCaption>
      </BlockquoteFigure>
      <p>
        The rest of this page applies that idea to error messages and empty
        states.
      </p>
    </Prose>
  );
}
