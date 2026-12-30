import { Portal } from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [anchor, setAnchor] = createSignal<HTMLButtonElement | null>(null);
  const [mounted, setMounted] = createSignal(true);
  return (
    <>
      <button tabindex={0} ref={setAnchor}>
        Before portal
      </button>
      <button tabindex={0}>After portal</button>
      <button tabindex={0} onClick={() => setMounted(false)}>
        Remove portal
      </button>
      {mounted() && (
        <Portal id="panel" preserveTabOrder preserveTabOrderAnchor={anchor()}>
          <button tabindex={0}>First control</button>
          <button tabindex={0}>Last control</button>
        </Portal>
      )}
    </>
  );
}
