import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { lazy, Loading, createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const LazyButton = lazy(() => import("./lazy-button.solid.tsx"));

export default function Example() {
  const [rendered, setRendered] = createSignal(true);

  return (
    <>
      <button tabindex={0} onClick={() => setRendered((value) => !value)}>
        Toggle portal
      </button>
      {rendered() && <Ariakit.Portal>Detached portal content</Ariakit.Portal>}
      <Ariakit.Portal>
        <Loading fallback="Loading lazy portal">
          <LazyButton />
        </Loading>
      </Ariakit.Portal>
      <Notes />
    </>
  );
}

function Notes() {
  const [dock, setDock] = createSignal<HTMLDivElement | null>(null);
  const [preserve, setPreserve] = createSignal(true);
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={preserve()}
          onChange={(event) => setPreserve(event.currentTarget.checked)}
        />
        Keep notes in the tab order
      </label>
      <div role="group" aria-label="Dock" ref={setDock}>
        <Ariakit.Button {...styles(button)}>New note</Ariakit.Button>
      </div>
      <Ariakit.Portal portalElement={dock()} preserveTabOrder={preserve()}>
        <section aria-label="Notes">
          <Ariakit.Portal portal={false}>
            <Ariakit.Portal>
              <Ariakit.Button {...styles(button)}>Edit note</Ariakit.Button>
            </Ariakit.Portal>
          </Ariakit.Portal>
        </section>
      </Ariakit.Portal>
    </>
  );
}
