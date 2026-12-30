import { Portal } from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [anchor, setAnchor] = createSignal<HTMLButtonElement | null>(null);
  const [mounted, setMounted] = createSignal(true);
  return (
    <>
      <button ref={setAnchor}>Before portal</button>
      <button>After portal</button>
      <button onClick={() => setMounted(false)}>Remove portal</button>
      {mounted() && (
        <Portal id="panel" preserveTabOrder preserveTabOrderAnchor={anchor()}>
          <button>First control</button>
          <button>Last control</button>
        </Portal>
      )}
    </>
  );
}
