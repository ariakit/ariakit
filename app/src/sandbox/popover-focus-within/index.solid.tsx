import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [focusWithin, setFocusWithin] = createSignal(false);
  return (
    <>
      <Ariakit.PopoverProvider>
        <div
          role="group"
          class={focusWithin() ? "focus-within" : undefined}
          onFocusIn={() => setFocusWithin(true)}
          onFocusOut={() => setFocusWithin(false)}
        >
          <Ariakit.PopoverDisclosure>Accept invite</Ariakit.PopoverDisclosure>
          <Ariakit.Popover portal>
            <Ariakit.PopoverHeading>Team meeting</Ariakit.PopoverHeading>
            <Ariakit.Button>Accept</Ariakit.Button>
          </Ariakit.Popover>
        </div>
      </Ariakit.PopoverProvider>
      <Ariakit.Button>External button</Ariakit.Button>
    </>
  );
}
