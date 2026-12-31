import * as Ariakit from "@ariakit/solid";
import { createSignal, onSettled } from "solid-js";

// The parent hovercard installs a capture-phase document "mousemove" listener
// to track hover intent. The regression this sandbox guards against tears that
// listener down and reinstalls it every time a nested hovercard mounts or
// unmounts — a synchronous swap with no visible effect. To make it observable,
// this counter tracks capture-phase "mousemove" listener installs on the
// document. Toggling the nested hovercard must leave the count unchanged.
function createMouseMoveListenerCounter() {
  const [installs, setInstalls] = createSignal(0);

  onSettled(() => {
    // Patching addEventListener is the only way to observe listener installs (a
    // real listener could only observe the events). Keep the original itself so
    // the exact method is restored on cleanup.
    // oxlint-disable-next-line unbound-method
    const originalAddEventListener = document.addEventListener;
    document.addEventListener = (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => {
      const capture =
        options === true || (typeof options === "object" && !!options?.capture);
      if (type === "mousemove" && capture) {
        setInstalls((count) => count + 1);
      }

      return originalAddEventListener.call(document, type, listener, options);
    };

    return () => {
      document.addEventListener = originalAddEventListener;
    };
  });

  return installs;
}

function NestedHovercard() {
  const [open, setOpen] = createSignal(false);

  return (
    <>
      <button type="button" onClick={() => setOpen((value) => !value)}>
        Toggle nested
      </button>
      {open() && (
        <Ariakit.HovercardProvider open={open()} setOpen={setOpen}>
          <Ariakit.HovercardAnchor>Nested anchor</Ariakit.HovercardAnchor>
          <Ariakit.Hovercard
            portal
            // The nested card is always open here, so its own hover-intent
            // listeners are unnecessary. Disabling them keeps the install
            // counter measuring only the parent hovercard's listener.
            hideOnHoverOutside={false}
            // Keep outside focus from closing the nested hovercard before the
            // Escape behavior can be exercised.
            hideOnInteractOutside={false}
            aria-label="Nested hovercard"
          >
            Nested content
          </Ariakit.Hovercard>
        </Ariakit.HovercardProvider>
      )}
    </>
  );
}

export default function Example() {
  const mouseMoveListenerInstalls = createMouseMoveListenerCounter();

  return (
    <>
      <p>
        Parent hovercard mousemove listener installs:{" "}
        <output aria-label="Parent hovercard mousemove listener installs">
          {mouseMoveListenerInstalls()}
        </output>
      </p>
      <Ariakit.HovercardProvider open>
        <Ariakit.HovercardAnchor>Parent anchor</Ariakit.HovercardAnchor>
        <Ariakit.Hovercard aria-label="Parent hovercard">
          <NestedHovercard />
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
      <label>
        Outside input
        <input />
      </label>
    </>
  );
}
