import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { Portal } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

const fruits = ["Apple", "Banana", "Cherry", "Grape", "Orange"];

interface ShadowHostProps {
  children: JSX.Element;
}

function ShadowHost(props: ShadowHostProps) {
  const [root, setRoot] = createSignal<ShadowRoot | null>(null, {
    ownedWrite: true,
  });
  return (
    <div
      ref={(host) => {
        setRoot(host.shadowRoot ?? host.attachShadow({ mode: "open" }));
      }}
    >
      <Show when={root()} keyed>
        {(root) => <Portal mount={root}>{props.children}</Portal>}
      </Show>
    </div>
  );
}

const listStyle = {
  padding: "16px",
  background: "Canvas",
  border: "1px solid GrayText",
};

function Items({ prefix }: { prefix: string }) {
  return fruits.map((fruit) => (
    <Ariakit.ComboboxItem
      value={fruit}
      aria-label={`${prefix} ${fruit}`}
      style={{ display: "block", padding: "4px 8px" }}
    />
  ));
}

export default function Example() {
  return (
    <ShadowHost>
      <style>{"[data-active-item] { background: Highlight; }"}</style>
      <Ariakit.ComboboxProvider>
        <Ariakit.Combobox aria-label="Popover fruit" autoSelect />
        {/* The popover stays in the shadow root with the rest of the
        component instead of moving to the document body. */}
        <Ariakit.ComboboxPopover
          portal={false}
          aria-label="Popover fruit options"
          style={listStyle}
        >
          <Items prefix="Popover" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <Ariakit.ComboboxProvider>
        <Ariakit.Combobox aria-label="List fruit" autoSelect />
        <Ariakit.ComboboxList
          alwaysVisible
          aria-label="List fruit options"
          style={listStyle}
        >
          <Items prefix="List" />
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxProvider>
    </ShadowHost>
  );
}
