import * as Ariakit from "@ariakit/solid";
import { Portal } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

export default function Example() {
  const [count, setCount] = createSignal(0);
  const [shadow, setShadow] = createSignal<ShadowRoot>();

  const setHost = (host: HTMLDivElement) => {
    setShadow(host.shadowRoot ?? host.attachShadow({ mode: "open" }));
  };

  return (
    <>
      <p>Opened {count()} times</p>
      <div ref={setHost} />
      <Show when={shadow()} keyed>
        {(root) => (
          <Portal mount={root}>
            <Ariakit.HovercardProvider
              timeout={20}
              hideTimeout={20}
              setOpen={(open) => {
                if (open) {
                  setCount((value) => value + 1);
                }
              }}
            >
              <Ariakit.HovercardAnchor href="#shadow-profile">
                @ariakit.com
              </Ariakit.HovercardAnchor>
              <Ariakit.Hovercard>
                <Ariakit.HovercardHeading>Ariakit</Ariakit.HovercardHeading>
              </Ariakit.Hovercard>
            </Ariakit.HovercardProvider>
          </Portal>
        )}
      </Show>
    </>
  );
}
