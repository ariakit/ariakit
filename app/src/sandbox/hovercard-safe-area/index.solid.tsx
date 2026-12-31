import * as ak from "@ariakit/solid";
import { hovercard, hovercardHeading } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { styles } from "../styles.solid.ts";

interface ArticleLinkProps {
  title: string;
}

// The gutter leaves room for the next link between a link and its hovercard, so
// the mouse moves over the next link on its way to the hovercard.
function ArticleLink({ title }: ArticleLinkProps) {
  return (
    <ak.HovercardProvider placement="bottom-start">
      <ak.HovercardAnchor href="#article" {...styles(link)}>
        {title}
      </ak.HovercardAnchor>
      <ak.Hovercard gutter={64} {...styles(hovercard, { class: "w-72" })}>
        <ak.HovercardHeading {...styles(hovercardHeading)}>
          {title}
        </ak.HovercardHeading>
        <p>Read the {title.toLowerCase()}.</p>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

export default function Example() {
  return (
    <div class="flex flex-col items-start gap-4">
      <ArticleLink title="First article" />
      <ArticleLink title="Second article" />
    </div>
  );
}
