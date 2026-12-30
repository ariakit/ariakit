import { Blockquote } from "@ariakit/ui/components/blockquote.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";

export default function Example() {
  return (
    <Prose className="w-[34rem] max-w-full">
      <p>
        The release notes describe the most visible change of the update in one
        line:
      </p>
      <Blockquote>
        <p>
          Dialogs now return focus to the element that opened them, even after
          the page renders again.
        </p>
      </Blockquote>
      <p>
        The same fix covers menus and popovers, so no extra setup is needed for
        them.
      </p>
    </Prose>
  );
}
