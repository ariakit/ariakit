import * as Ariakit from "@ariakit/solid";
import { lazy, Loading, createSignal } from "solid-js";

const LazyButton = lazy(() => import("./lazy-button.solid.tsx"));

export default function Example() {
  const [rendered, setRendered] = createSignal(true);

  return (
    <>
      <button onClick={() => setRendered((value) => !value)}>
        Toggle portal
      </button>
      {rendered() && <Ariakit.Portal>Detached portal content</Ariakit.Portal>}
      <Loading fallback="Loading lazy portal">
        <Ariakit.Portal>
          <LazyButton />
        </Ariakit.Portal>
      </Loading>
    </>
  );
}
