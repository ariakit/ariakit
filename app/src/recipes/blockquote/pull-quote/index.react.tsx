import { Blockquote } from "@ariakit/ui/components/blockquote.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";

const sentence = "The width of the column decides how fast people read.";

export default function Example() {
  return (
    <div className="@container/article w-[48rem] max-w-full">
      <article className="mx-auto max-w-[30rem]">
        <Prose>
          <p>
            We tested four article layouts with the same text. Readers finished
            the narrowest one first and remembered more of it a day later.
          </p>
          {/* A pull quote repeats words from the article, so it is an aside,
              not a quote from another source. Inside an article, the aside is
              not a landmark. */}
          <Blockquote
            render={<aside />}
            $bar={false}
            $marks
            $size={1.375}
            $weight="semibold"
            className="text-balance @[44rem]/article:-mx-12"
          >
            <p>{sentence}</p>
          </Blockquote>
          <p>
            {sentence} Long lines make the eyes travel back too far to find the
            next line, so people skip words or read the same line twice.
          </p>
        </Prose>
      </article>
    </div>
  );
}
