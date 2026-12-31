import * as Ariakit from "@ariakit/solid";
import { dynamic } from "@solidjs/web";
import type { ComponentProps } from "@solidjs/web";
import { createSignal } from "solid-js";

function Link(props: ComponentProps<"a">) {
  return <a {...props} href="#link" />;
}

function Card(props: ComponentProps<"div">) {
  return <div {...props} />;
}

export default function Example() {
  const [link, setLink] = createSignal(true);
  const LinkOrCard = dynamic(() => (link() ? Link : Card));
  const DivOrButton = dynamic(() => (link() ? "div" : "button"));
  return (
    <div class="flex flex-col items-start gap-4 p-4">
      <Ariakit.Focusable>Default tag</Ariakit.Focusable>
      <Ariakit.Focusable disabled>Disabled default tag</Ariakit.Focusable>
      <Ariakit.Focusable<"a"> disabled render={Link}>
        Disabled link
      </Ariakit.Focusable>
      <Ariakit.Focusable render={Card}>Component</Ariakit.Focusable>
      <Ariakit.Focusable<"a" | "div"> render={LinkOrCard}>
        Changes its tag
      </Ariakit.Focusable>
      <Ariakit.Focusable<"div" | "button"> render={DivOrButton}>
        Becomes a button
      </Ariakit.Focusable>
      <Ariakit.ComboboxProvider>
        <Ariakit.Combobox aria-label="Search" />
        <Ariakit.ComboboxCancel<"div">
          hideWhenEmpty
          render={(props) => <div {...props} />}
        />
      </Ariakit.ComboboxProvider>
      <button type="button" onClick={() => setLink((link) => !link)}>
        Change tag
      </button>
    </div>
  );
}
